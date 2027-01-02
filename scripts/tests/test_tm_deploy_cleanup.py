"""Run the deployment shell against a private staging tree and fake services on Linux."""

import base64
import fcntl
import hashlib
import io
import json
from pathlib import Path
import re
import subprocess
import tarfile
import tempfile
import unittest


SOURCE = (Path(__file__).resolve().parents[1] / "deploy_tm_server.ps1").read_text(encoding="utf-8-sig")
SCRIPT = re.search(r"(?ms)^\$remoteScript = @'\n(.*?)\n'@$", SOURCE).group(1)
ELO = re.search(r'^elo_files="([^"]+)"$', SCRIPT, re.MULTILINE).group(1).split()
GIT_SHA = "a" * 40
DEPS_SHA = "b" * 64


class DeployCleanupTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve()
        self.runtime = self.root / "tm-runtime/staging"
        self.previous = self.runtime / "releases/previous"
        self.current = self.runtime / "current"
        self.db = self.runtime / "shared/db/game.db"
        self.deps = self.runtime / "shared/deps"
        self.lock_info = self.runtime.parent / ".deploy.lock.info"
        self.scratch = self.root / "scratch"
        self.archive = self.root / "run.tar.gz"
        self.foreign = self.deps / f".tmp-{DEPS_SHA}-other"
        for path in (self.previous, self.db.parent, self.foreign, self.scratch, self.runtime / "shared/elo"):
            path.mkdir(parents=True)
        self.current.symlink_to(self.previous)
        self.db.write_bytes(b"existing database")
        self.foreign.joinpath("keep").write_bytes(b"other run")
        (self.scratch / "run").mkdir()
        (self.scratch / "run/keep").write_bytes(b"pre-existing")
        for name in ("data.json", "elo-data.json"):
            (self.runtime / "shared/elo" / name).write_text("{}")
        with tarfile.open(self.archive, "w:gz") as archive:
            for name in ["build/index.html", "build/src/server/server.js", "assets/Prototype.ttf",
                         "package.json", "package-lock.json", "README.md", "CHANGELOG.md",
                         *("elo/" + file for file in ELO)]:
                info = tarfile.TarInfo(name)
                info.size = 2
                archive.addfile(info, io.BytesIO(b"{}"))

    def deploy(self, expected, *, npm="mkdir node_modules", node="echo v26", noop=False,
               busy=False, restart="true", baseline="", bad_digest=False, replaced=False):
        digest = hashlib.sha256(self.archive.read_bytes()).hexdigest()
        manifest = json.dumps(dict(environment="staging", gitSha=GIT_SHA, artifactSha256=digest,
                                   sourceTreeClean=True))
        values = {
            "NODE_BIN_DIR": "", "ARCHIVE": self.archive, "ARCHIVE_BASE": "run",
            "RUNTIME_ROOT": self.runtime, "CURRENT_LINK": self.current, "LEGACY_ROOT": self.root / "legacy",
            "SERVICE": "fixture", "ELO_SERVICE": "", "HEALTH": "http://unused.invalid", "ELO_HEALTH": "",
            "ARTIFACT_SHA": "0" * 64 if bad_digest else digest, "GIT_SHA": GIT_SHA, "ENV": "staging",
            "FORCE_REDEPLOY": int(not noop), "SOURCE_TREE_CLEAN": "true", "RUN_TOKEN": "fixture-run",
            "EXPECTED_RELEASE_BASELINE_B64": baseline, "DEPENDENCY_SHA": DEPS_SHA,
            "STAGING_MANIFEST_B64": base64.b64encode(manifest.encode()).decode(),
        }
        script = SCRIPT.replace("/tmp/", str(self.scratch) + "/").replace("/home/openclaw/", str(self.root) + "/")
        for key, value in values.items():
            script = script.replace("__" + key + "__", str(value))
        self.assertNotRegex(script, r"__[A-Z_]+__")
        stubs = f"""
node() {{ {node}; }}
npm() {{ {npm}; }}
systemctl() {{
  case "$2" in
    cat) echo "WorkingDirectory=$current_link" ;;
    restart) {restart} ;;
    *) return 99 ;;
  esac
}}
curl() {{ echo '{manifest}'; }}
"""
        result = subprocess.run(["bash", "-s"], input=stubs + script, text=True, capture_output=True,
                                cwd=self.root, env={"PATH": "/usr/bin:/bin", "HOME": str(self.root)}, timeout=10)
        self.assertEqual(expected, result.returncode, result.stdout + result.stderr)
        self.assertEqual(b"pre-existing", (self.scratch / "run/keep").read_bytes())
        scratch = [p for p in self.scratch.iterdir() if p.name != "run"]
        installs = [p for p in self.deps.glob(".tmp-*") if p != self.foreign]
        if replaced:
            self.assertEqual("replacement", self.archive.read_text().strip())
            self.assertEqual(1, len(scratch))
            self.assertTrue(scratch[0].is_symlink())
            self.assertTrue(scratch[0].samefile(self.previous))
            self.assertEqual(1, len(installs))
            self.assertTrue((installs[0] / "keep").is_file())
        else:
            self.assertFalse(self.archive.exists() or self.archive.is_symlink())
            self.assertEqual([], scratch + installs)
        self.assertEqual(b"other run", (self.foreign / "keep").read_bytes())
        self.assertEqual(b"existing database", self.db.read_bytes())
        self.assertTrue(self.previous.is_dir())
        if not busy:
            self.assertFalse(self.lock_info.exists())
        if expected or noop:
            self.assertEqual(self.previous, self.current.resolve())
        return result.stdout

    def test_failed_install_keeps_exit_code_and_removes_only_own_files(self):
        self.deploy(42, npm="mkdir node_modules; exit 42")

    def test_interrupted_install(self):
        self.deploy(143, npm='kill -TERM "$$"')

    def test_hangup_during_install(self):
        self.deploy(129, npm='kill -HUP "$$"')

    def test_sigint_during_install(self):
        self.deploy(130, npm='kill -INT "$$"')

    def test_cleanup_refuses_replaced_paths(self):
        self.deploy(42, replaced=True, npm="""
          mv "$archive" "$HOME/moved-archive"
          echo replacement > "$archive"
          mv "$release_root" "$HOME/moved-release"
          ln -s "$previous_current" "$release_root"
          mv "$deps_tmp" "$HOME/moved-install"
          mkdir "$deps_tmp"
          touch "$deps_tmp/keep"
          exit 42""")

    def test_failed_node_probe(self):
        self.deploy(28, node="return 28")

    def test_busy_lock_preserves_owner(self):
        self.lock_info.write_text("owner")
        with (self.runtime.parent / ".deploy.lock").open("a") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            self.deploy(75, busy=True)
        self.assertEqual("owner", self.lock_info.read_text())

    def test_stale_baseline(self):
        self.deploy(46, baseline="e30=")

    def test_checksum_failure(self):
        self.deploy(1, bad_digest=True)

    def test_noop_does_not_install(self):
        self.assertIn("Deploy no-op", self.deploy(0, noop=True, npm="exit 42"))
        self.assertFalse((self.deps / DEPS_SHA).exists())

    def test_restart_failure_rolls_back_and_keeps_cache(self):
        self.deploy(1, restart="return 1")
        self.assertEqual([self.previous], list(self.previous.parent.iterdir()))
        self.assertTrue((self.deps / DEPS_SHA / "node_modules").is_dir())

    def test_success_keeps_published_files(self):
        self.assertIn("Deploy ok", self.deploy(0))
        self.assertNotEqual(self.previous, self.current.resolve())
        self.assertTrue((self.current / "build/index.html").is_file())
        self.assertTrue((self.current / "node_modules").samefile(self.deps / DEPS_SHA / "node_modules"))

    def test_cached_install_preserves_dependencies(self):
        cached = self.deps / DEPS_SHA / "node_modules"
        cached.mkdir(parents=True)
        (cached / "keep").touch()
        self.assertIn("Deploy ok", self.deploy(0, npm="exit 42"))
        self.assertTrue((self.current / "node_modules/keep").samefile(cached / "keep"))


if __name__ == "__main__":
    unittest.main()
