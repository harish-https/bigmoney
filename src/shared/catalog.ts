import type {
  AssetCardDefinition,
  BizNewsCardDefinition,
  CardCatalog,
  Industry,
} from './types.js';

const VALID_INDUSTRIES = new Set<Industry>([
  'Sports',
  'Food',
  'Travel',
  'Entertainment',
  'Technology',
]);

function assertValidAssetCard(card: AssetCardDefinition): void {
  if (!card.id || !card.name || card.name.trim().length === 0) {
    throw new Error(`Invalid card: missing name/id (${JSON.stringify(card)})`);
  }
  if (!VALID_INDUSTRIES.has(card.industry)) {
    throw new Error(`Card "${card.name}" has invalid industry: ${card.industry}`);
  }
  if (typeof card.value !== 'number' || Number.isNaN(card.value) || card.value <= 0) {
    throw new Error(`Card "${card.name}" has invalid value: ${card.value}`);
  }
  if (typeof card.income !== 'number' || Number.isNaN(card.income) || card.income <= 0) {
    throw new Error(`Card "${card.name}" has invalid income: ${card.income}`);
  }
  if (!card.artMotif || card.artMotif.trim().length === 0) {
    throw new Error(`Card "${card.name}" is missing an illustration artMotif`);
  }
}

function assertValidBizNewsCard(card: BizNewsCardDefinition): void {
  if (!card.id || !card.title || card.title.trim().length === 0) {
    throw new Error(`Invalid Biz News card: missing title/id (${JSON.stringify(card)})`);
  }
  if (!card.text || card.text.trim().length === 0) {
    throw new Error(`Biz News "${card.title}" is missing effect text`);
  }
  if (!card.artMotif || card.artMotif.trim().length === 0) {
    throw new Error(`Biz News "${card.title}" is missing an illustration artMotif`);
  }
}

export function buildCardCatalog(
  cardsJson: {
    startupAssets: AssetCardDefinition[];
    goldAssets: AssetCardDefinition[];
  },
  bizNewsJson: {
    bizNewsCards: BizNewsCardDefinition[];
  },
): CardCatalog {
  const byAssetId: Record<string, AssetCardDefinition> = {};
  for (const card of cardsJson.startupAssets) {
    assertValidAssetCard(card);
    byAssetId[card.id] = card;
  }
  for (const card of cardsJson.goldAssets) {
    assertValidAssetCard(card);
    byAssetId[card.id] = card;
  }

  const byBizNewsId: Record<string, BizNewsCardDefinition> = {};
  for (const card of bizNewsJson.bizNewsCards) {
    assertValidBizNewsCard(card);
    byBizNewsId[card.id] = card;
  }

  return {
    startupAssets: cardsJson.startupAssets,
    goldAssets: cardsJson.goldAssets,
    bizNewsCards: bizNewsJson.bizNewsCards,
    byAssetId,
    byBizNewsId,
  };
}
