import {findTranslation} from '@/client/directives/i18n';

// Assembler generates names from an adjective, a noun and an optional ending.
// Look up the noun first so the adjective agrees with its grammatical gender.
export function translateAssembledTitle(title: string): string {
  const match = /^(\S+) (.+?)(?: (of .+|Mk II))?$/.exec(title);
  if (!match) {
    return title;
  }
  const [, adjective, noun, ending] = match;
  for (const gender of ['m', 'f', 'n']) {
    const subject = findTranslation(`Assembler noun (${gender}): ${noun}`);
    if (subject !== undefined) {
      const modifier = findTranslation(`Assembler adjective (${gender}): ${adjective}`);
      const suffix = ending === undefined ? '' : findTranslation(`Assembler ending: ${ending}`);
      if (modifier && suffix !== undefined) {
        return [modifier, subject, suffix].join(' ').trim();
      }
    }
  }
  return title;
}

// AssemblerGenerator.compactTexts combines several production changes into one
// sentence. Recover the individual printed rules, keeping their original order.
function translateSentence(sentence: string): string {
  const translated = findTranslation(sentence);
  if (translated) {
    return sentence.endsWith('.') && !translated.endsWith('.') ? translated + '.' : translated;
  }
  if (!/^(Increase|Decrease) your .+ production \d+ steps?\.$/.test(sentence)) {
    return sentence;
  }
  const changes = [];
  let verb = '';
  for (const part of sentence.slice(0, -1).split(/, | and /)) {
    const match = /^(?:(increase|decrease) your )?(\S+ production \d+ steps?)$/i.exec(part);
    if (!match) {
      return sentence;
    }
    if (match[1]) {
      verb = match[1].toLowerCase() === 'increase' ? 'Increase' : 'Decrease';
    }
    const change = findTranslation(`${verb} your ${match[2]}.`);
    if (!change) {
      return sentence;
    }
    changes.push(change.endsWith('.') ? change : change + '.');
  }
  return changes.join(' ');
}

/** Applies only to generated Assembler descriptions and pricing lines, never to user-authored text. */
export function translateAssembledText(text: string): string {
  const tags = findTranslation('Assembler: Tags');
  if (tags === undefined) {
    return text;
  }
  if (text.startsWith('Tags: ')) {
    const names = text.slice('Tags: '.length).replace(/[a-z]+/g, (tag) => findTranslation(`Assembler tag: ${tag}`) ?? tag);
    return `${tags}: ${names}`;
  }
  return text.split(/(?<=\.) /).map(translateSentence).join(' ');
}
