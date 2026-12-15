import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCardCatalog } from '../shared/catalog.js';
import type {
  AssetCardDefinition,
  BizNewsCardDefinition,
  CardCatalog,
  GameConfigData,
} from '../shared/types.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Works from both src/server and dist/server
const ROOT_DIR = fs.existsSync(path.resolve(__dirname, '../../data/cards.json'))
  ? path.resolve(__dirname, '../..')
  : path.resolve(process.cwd());

export function loadGameData(): {
  config: GameConfigData;
  catalog: CardCatalog;
} {
  const dataDir = path.join(ROOT_DIR, 'data');
  const config = JSON.parse(
    fs.readFileSync(path.join(dataDir, 'game-config.json'), 'utf-8'),
  ) as GameConfigData;
  const cardsJson = JSON.parse(
    fs.readFileSync(path.join(dataDir, 'cards.json'), 'utf-8'),
  ) as {
    startupAssets: AssetCardDefinition[];
    goldAssets: AssetCardDefinition[];
  };
  const bizNewsJson = JSON.parse(
    fs.readFileSync(path.join(dataDir, 'biz-news.json'), 'utf-8'),
  ) as {
    bizNewsCards: BizNewsCardDefinition[];
  };

  return {
    config,
    catalog: buildCardCatalog(cardsJson, bizNewsJson),
  };
}
