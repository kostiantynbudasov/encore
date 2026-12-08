import { describe, it } from 'node:test';
import { RuleTester } from 'eslint';
import vue from 'eslint-plugin-vue';
import rule from './live-count-name.js';

RuleTester.describe = describe;
RuleTester.it = it;

const parser = vue.configs['flat/base'].find((c) => c.languageOptions?.parser).languageOptions
  .parser;
const tester = new RuleTester({
  languageOptions: { parser, ecmaVersion: 2022, sourceType: 'module' },
});
const sfc = (template) => ({ code: `<template>${template}</template>`, filename: 'X.vue' });

tester.run('[RULE-5] live-count-name', rule, {
  valid: [
    sfc(
      `<button :aria-label="t('web.chat.unreadLabel')">{{ plural('web.chat.unread', count) }}</button>`,
    ),
    sfc(`<button type="button">{{ t('web.chat.send') }}</button>`),
    sfc(`<span>{{ plural('ui.coins', balance) }}</span>`),
    sfc(`<button :title="plural('x', 1)">Go</button>`),
  ],
  invalid: [
    {
      ...sfc(`<button type="button">{{ plural('web.chat.unread', count) }}</button>`),
      errors: [{ messageId: 'liveName' }],
    },
    {
      ...sfc(`<UiButton><strong>{{ n(total) }}</strong> coins</UiButton>`),
      errors: [{ messageId: 'liveName' }],
    },
    {
      ...sfc(`<div role="button">{{ plural('x', count) }}</div>`),
      errors: [{ messageId: 'liveName' }],
    },
  ],
});
