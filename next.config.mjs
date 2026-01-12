import createNextIntlPlugin from 'next-intl/plugin';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const pkg = require('./package.json');

const withNextIntl = createNextIntlPlugin(
    './src/i18n/request.js'
);

/** @type {import('next').NextConfig} */
const nextConfig = {
    env: {
        NEXT_PUBLIC_APP_VERSION: pkg.version
    }
};

export default withNextIntl(nextConfig);
