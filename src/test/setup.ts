import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(cleanup);

// jsdom has no pointer capture. The scripts are tested without a page.
if (typeof Element !== 'undefined')
  Element.prototype.setPointerCapture ??= () => {};
