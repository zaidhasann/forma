// SPDX-License-Identifier: AGPL-3.0-or-later
export const SITE_CONFIG = {
  appName: 'Forma',
  version: process.env.NEXT_PUBLIC_APP_VERSION || '1.0.0',
  githubRepoUrl: process.env.NEXT_PUBLIC_GITHUB_URL || '',
  windowsDownloadUrl: process.env.NEXT_PUBLIC_DOWNLOAD_URL || '',
  upiId: process.env.NEXT_PUBLIC_UPI_ID || '',
  upiName: process.env.NEXT_PUBLIC_UPI_NAME || '',
  kofiUsername: process.env.NEXT_PUBLIC_KOFI_USERNAME || '',
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || '',
};
