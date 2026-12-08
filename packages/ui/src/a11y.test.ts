import { composeStories } from '@storybook/vue3-vite';
import { mount } from '@vue/test-utils';
import axe from 'axe-core';
import { afterEach, describe, it } from 'vitest';
import * as chatMessage from './components/ChatMessage.stories';
import * as giftCard from './components/GiftCard.stories';
import * as streamList from './components/StreamList.stories';
import * as toastStack from './components/ToastStack.stories';
import * as uiButton from './components/UiButton.stories';
import * as uiTextField from './components/UiTextField.stories';

/**
 * NFR-A11Y-01 in CI: every story renders and passes axe with no violations.
 * Colour contrast needs real layout, which jsdom lacks; Storybook's a11y panel checks it in a browser.
 */
const suites = { uiButton, uiTextField, giftCard, chatMessage, streamList, toastStack };

afterEach(() => {
  document.body.innerHTML = '';
});

describe('[NFR-A11Y-01] UI kit stories pass axe', () => {
  for (const [suite, module] of Object.entries(suites)) {
    for (const [name, Story] of Object.entries(composeStories(module))) {
      // The test's own `expect`: Storybook replaces the global one, and Vitest would
      // then not see the assertion (requireAssertions).
      it(`${suite} / ${name}`, async ({ expect }) => {
        const host = document.createElement('main');
        document.body.appendChild(host);
        mount(Story, { attachTo: host });
        const result = await axe.run(host, { rules: { 'color-contrast': { enabled: false } } });
        expect(result.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
      });
    }
  }
});
