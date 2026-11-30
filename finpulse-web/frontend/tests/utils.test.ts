import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { resolveAssetType, isIndexSymbol } from '../src/utils/assetUtils.ts';
import { pageCache } from '../src/utils/cache.ts';

describe('assetUtils', () => {
  it('resolves Forex, Crypto, Commodities, Index, and Stock symbols', () => {
    assert.equal(resolveAssetType('EURUSD=X'), 'Forex');
    assert.equal(resolveAssetType('BTC-USD'), 'Crypto');
    assert.equal(resolveAssetType('ETH-USDT'), 'Crypto');
    assert.equal(resolveAssetType('GC=F'), 'Commodities');
    assert.equal(resolveAssetType('^GSPC'), 'Index');
    assert.equal(resolveAssetType('AAPL'), 'Stock');
    assert.equal(resolveAssetType('RELIANCE.NS'), 'Stock');
    assert.equal(resolveAssetType(''), 'Stock');
  });

  it('identifies index symbols accurately', () => {
    assert.equal(isIndexSymbol('^NSEI'), true);
    assert.equal(isIndexSymbol('NIFTY50'), true);
    assert.equal(isIndexSymbol('SENSEX'), true);
    assert.equal(isIndexSymbol('AAPL'), false);
    assert.equal(isIndexSymbol(''), false);
  });
});

describe('pageCache', () => {
  beforeEach(() => {
    pageCache.clearAll();
  });

  it('stores and retrieves cached values within TTL', () => {
    pageCache.set('quote:AAPL', { price: 225.5 });
    assert.deepEqual(pageCache.get<{ price: number }>('quote:AAPL'), { price: 225.5 });
  });

  it('expires entries when TTL is exceeded and supports clear/clearAll', () => {
    pageCache.set('quote:MSFT', { price: 410 });
    assert.equal(pageCache.get('quote:MSFT', -1), null);

    pageCache.set('a', 1);
    pageCache.set('b', 2);
    pageCache.clear('a');
    assert.equal(pageCache.get('a'), null);
    assert.equal(pageCache.get('b'), 2);

    pageCache.clearAll();
    assert.equal(pageCache.get('b'), null);
  });
});

