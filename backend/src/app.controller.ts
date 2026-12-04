import { Controller, Get, Header, NotFoundException, Res } from '@nestjs/common';
import { Response } from 'express';

const DEFAULT_GITHUB_REPO = 'primeyieldventures123-max/CRM--Employee';

@Controller('app-update')
export class AppController {
  private getRepo(): string {
    return process.env.GITHUB_REPO || DEFAULT_GITHUB_REPO;
  }

  private getGitHubHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'Sangamam-CRM-Backend',
    };
    if (process.env.GITHUB_TOKEN) {
      headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    }
    return headers;
  }

  private async fetchLatestRelease() {
    const repo = this.getRepo();
    const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: this.getGitHubHeaders(),
    });
    if (!res.ok) {
      throw new NotFoundException('No OTA release available');
    }
    return res.json();
  }

  @Get('latest')
  @Header('Cache-Control', 'no-store')
  async getLatest() {
    const release = await this.fetchLatestRelease();
    const asset = (release.assets || []).find((a: any) => a.name === 'bundle.zip');
    if (!asset) {
      throw new NotFoundException('bundle.zip not found in latest release');
    }

    return {
      version: release.tag_name || release.name || String(release.id),
      url: asset.browser_download_url,
      proxyPath: '/api/app-update/bundle',
      publishedAt: release.published_at,
    };
  }

  @Get('bundle')
  async downloadBundle(@Res() res: Response) {
    const release = await this.fetchLatestRelease();
    const asset = (release.assets || []).find((a: any) => a.name === 'bundle.zip');
    if (!asset) {
      throw new NotFoundException('bundle.zip not found in latest release');
    }

    const headers = this.getGitHubHeaders();
    headers.Accept = 'application/octet-stream';

    const assetRes = await fetch(asset.url, { headers });
    if (!assetRes.ok) {
      throw new NotFoundException('Failed to download bundle.zip');
    }

    const arrayBuffer = await assetRes.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    res.set({
      'Content-Type': 'application/zip',
      'Content-Disposition': 'attachment; filename="bundle.zip"',
      'Content-Length': buffer.length,
      'Cache-Control': 'no-store',
    });
    res.end(buffer);
  }
}
