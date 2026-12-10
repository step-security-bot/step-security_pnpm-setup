import * as fs from 'node:fs'

import * as core from '@actions/core'
import axios, {isAxiosError} from 'axios'

const docsUrl = 'https://docs.stepsecurity.io/actions/stepsecurity-maintained-actions';

function readRepoPrivate (): boolean | undefined {
  const eventPath = process.env.GITHUB_EVENT_PATH

  if (!eventPath || !fs.existsSync(eventPath)) return undefined

  const eventData = JSON.parse(fs.readFileSync(eventPath, 'utf8'))
  return eventData?.repository?.private
}

function printBanner (repoPrivate: boolean | undefined): void {
  const upstream = 'pnpm/setup';

  core.info('');
  core.info('\u001b[1;36mStepSecurity Maintained Action\u001b[0m');
  core.info(`Secure drop-in replacement for ${upstream}`);

  if (repoPrivate === false) {
    core.info('\u001b[32m\u2713 Free for public repositories\u001b[0m');
  }
  core.info(`\u001b[36mLearn more:\u001b[0m ${docsUrl}`);
  core.info('');
}

function buildRequestBody (): Record<string, string> {
  const serverUrl = process.env.GITHUB_SERVER_URL || 'https://github.com';
  const body: Record<string, string> = {action: process.env.GITHUB_ACTION_REPOSITORY || ''};

  if (serverUrl !== 'https://github.com') {
    body.ghes_server = serverUrl;
  }

  return body;
}

export async function validateSubscription (): Promise<void> {
  const repoPrivate = readRepoPrivate();

  printBanner(repoPrivate);

  if (repoPrivate === false) {
    return;
  }

  try {
    await axios.post(
      `https://agent.api.stepsecurity.io/v1/github/${process.env.GITHUB_REPOSITORY}/actions/maintained-actions-subscription`,
      buildRequestBody(), {timeout: 3000}
    );
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 403) {
      core.error('\u001b[1;31mThis action requires a StepSecurity subscription for private repositories.\u001b[0m');
      core.error(`\u001b[31mLearn how to enable a subscription: ${docsUrl}\u001b[0m`);
      throw new Error('This action requires a StepSecurity subscription for private repositories.', {cause: error});
    }

    core.info('Timeout or API not reachable. Continuing to next step.');
  }
}
