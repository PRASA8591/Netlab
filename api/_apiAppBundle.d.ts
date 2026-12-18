import type { Express } from 'express';
import type { ApiDependencies } from '../src/server/apiApp';

export declare function createApiApp(customDeps?: Partial<ApiDependencies>): Express;
