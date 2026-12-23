<template>
  <div id="login-home" class="games-overview-container admin-home">
    <header class="games-overview-card admin-nav">
      <h1><HomeLink>{{ APP_NAME }}</HomeLink> — <span v-i18n>Login</span></h1>
    </header>
    <section class="games-overview-card login-card">
      <template v-if="user !== undefined">
        <p><span v-i18n="[user.name]">You are ${0}</span></p>
        <a class="btn btn-tone-quiet" :href="logoutURL" v-i18n>Log out</a>
      </template>
      <template v-else>
        <template v-if="loaded">
          <a v-if="loginProviders.includes('discord')" class="btn btn-primary" :href="loginUrl('discord')"><span v-i18n>Login with Discord</span></a>
          <a v-if="loginProviders.includes('google')" class="btn btn-primary" :href="loginUrl('google')"><span v-i18n>Login with Google</span></a>
          <p v-if="loginProviders.length === 0" v-i18n>Login isn't available on this server.</p>
        </template>
      </template>
    </section>
  </div>
</template>

<script lang="ts">
import {defineComponent} from 'vue';
import {paths} from '@/common/app/paths';
import {APP_NAME} from '@/common/constants';
import {consumeLoginReturnTo} from '@/client/utils/loginRedirect';
import {ProfileResponse, ProfileUser} from '@/common/app/ProfileResponse';
import {LoginProvider} from '@/common/app/LoginProvider';
import HomeLink from '@/client/components/common/HomeLink.vue';

const START_PATHS: Readonly<Record<LoginProvider, string>> = {
  discord: paths.AUTH_DISCORD_START,
  google: paths.AUTH_GOOGLE_START,
};

type Data = {
  user: ProfileUser | undefined;
  loginProviders: ReadonlyArray<LoginProvider>;
  loaded: boolean;
};

export default defineComponent({
  name: 'WrybitLoginHome',
  components: {HomeLink},
  data(): Data {
    return {user: undefined, loginProviders: [], loaded: false};
  },
  mounted() {
    fetch(paths.API_PROFILE)
      .then((resp) => {
        if (!resp.ok) {
          console.error('Unexpected server response: ' + resp.statusText);
          return null;
        }
        return resp.json();
      })
      .then((data: ProfileResponse | null) => {
        this.user = data?.user;
        this.loginProviders = data?.loginProviders ?? [];
        if (this.user !== undefined) {
          const returnTo = consumeLoginReturnTo();
          if (returnTo !== undefined) {
            window.location.href = returnTo;
          }
        }
      })
      .catch((err) => console.error(err))
      .finally(() => {
        this.loaded = true;
      });
  },
  computed: {
    APP_NAME(): string {
      return APP_NAME;
    },
    logoutURL(): string {
      return paths.API_LOGOUT;
    },
  },
  methods: {
    /** The URL that starts a login with `provider`, and returns to the page in this page's `redirect` parameter. */
    loginUrl(provider: LoginProvider): string {
      const start = '/' + START_PATHS[provider];
      const redirect = new URLSearchParams(window.location.search).get('redirect');
      if (redirect === null) {
        return start;
      }
      return start + '?redirect=' + encodeURIComponent(redirect);
    },
  },
});
</script>

<style scoped>
@media (max-width: 700px) {
  /* The optional-layout switch floats above the top-right corner of the page.
     Keep the login title out of that area and let it wrap instead of sliding
     underneath the button. */
  #login-home .admin-nav h1 {
    box-sizing: border-box;
    max-width: calc(100% - 120px);
    white-space: normal;
    overflow-wrap: anywhere;
  }
}
</style>
