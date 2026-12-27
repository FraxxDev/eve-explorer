/** Dati di gioco statici, disponibili dopo `load()`. */
import { latestBuild, loadGameData, type LatestBuild } from '../data/static.ts';
import { Archive } from '../domain/archive.ts';

class Game extends Archive {
  /** Ultima versione pubblicata da CCP, se il controllo è riuscito. */
  latest = $state.raw<LatestBuild | undefined>();

  async load(): Promise<void> {
    this.fill(await loadGameData());
  }

  get outdated(): boolean {
    return !!this.latest && this.latest.build > this.build;
  }

  async checkUpdate(): Promise<void> {
    this.latest = await latestBuild().catch(() => undefined);
  }
}

export const game = new Game();
