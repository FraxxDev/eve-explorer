import type { data as it } from '../it/data.ts';

export const data: typeof it = {
  httpError: (status, host) => `HTTP ${status} from ${host}`,
  cancelled: 'Request cancelled',
  noAnswer: (host) => `${host} is not responding`,
  loginRefused: (reason) => `CCP refused the login: ${reason}`,
  loginInvalid: 'Login invalid or expired: try again',
  loginExpired: 'Session expired: log in again',
  loginFailed: (status) => `Login failed (HTTP ${status})`,
  missingFile: (file) => `Data file ${file} is missing`,
  updateStopped: 'Update interrupted',
  fitDataNotReady: 'Fit data for this version is not ready yet: try again in a few hours',
  fitDataFailed: 'Could not download the fit data',
  noPartialDownload: (status) => `Partial download not available (HTTP ${status})`,
  unknownSize: 'Archive size unknown',
  badArchive: 'Invalid archive',
  notInArchive: (name) => `${name} is not in the archive`,
  notInPackage: (path) => `${path} not found in the package`,
  feedPause: 'zKillboard asks for a pause',
};
