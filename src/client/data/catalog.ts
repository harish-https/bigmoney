import gameConfigJson from '../../../data/game-config.json';
import cardsJson from '../../../data/cards.json';
import bizNewsJson from '../../../data/biz-news.json';
import { buildCardCatalog } from '../../shared/catalog';
import type {
  AssetCardDefinition,
  BizNewsCardDefinition,
  GameConfigData,
} from '../../shared/types';

export const GAME_CONFIG = gameConfigJson as unknown as GameConfigData;

export const CARD_CATALOG = buildCardCatalog(
  cardsJson as unknown as {
    startupAssets: AssetCardDefinition[];
    goldAssets: AssetCardDefinition[];
  },
  bizNewsJson as unknown as {
    bizNewsCards: BizNewsCardDefinition[];
  },
);
