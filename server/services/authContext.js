import { AsyncLocalStorage } from 'async_hooks';

export const authContextStorage = new AsyncLocalStorage();
