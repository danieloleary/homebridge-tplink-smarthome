import { EventEmitter } from 'events';
import { HomebridgeAPI } from 'homebridge/lib/api';
import type { Bulb, LightingEffectState } from 'tplink-smarthome-api';
// const rewire = require('rewire');

import HomeKitDeviceBulb from '../src/homekit-device/bulb';
import TplinkSmarthomePlatform from '../src/platform';

// const { TplinkAccessory } = require('../lib/tplink-accessory');

import {
  platformAccessories,
  platformAccessoriesIssues,
} from './fixtures/platform-accessories';

const log = () => {};
log.prefix = '';
log.debug = () => {};
log.error = () => {};
log.info = () => {};
log.success = () => {};
log.log = () => {};
log.warn = () => {};

describe('TplinkSmarthomePlatform', function () {
  let platform: TplinkSmarthomePlatform;
  let tplinkDevice: EventEmitter;
  beforeEach(function () {
    platform = new TplinkSmarthomePlatform(
      log,
      { platform: '', name: 'tplink' },
      new HomebridgeAPI()
    );

    tplinkDevice = new EventEmitter();
    Object.assign(tplinkDevice, {
      id: 'ABC',
      deviceType: 'plug',
      model: 'HS100',
      supportsDimmer: false,
      alias: 'TEST',
    });
  });

  // describe('~createTplinkAccessory', function () {
  //   const createTplinkAccessory = TplinkSmarthomePlatform.__get__(
  //     'createTplinkAccessory'
  //   );
  //   // const platform = { config: { switchModels: ['HS200'] } };
  //   it('should create TplinkAccessory', function () {
  //     const accessory = createTplinkAccessory(platform, null, tplinkDevice);
  //     expect(accessory).to.be.instanceof(TplinkAccessory);
  //   });
  // });

  describe('lighting effect switches', () => {
    const effect: LightingEffectState = {
      id: '1234',
      name: 'Sunrise',
      enable: 0,
      sequence: [[30, 80, 100]],
    };
    const getLightingEffect = jest.fn<Promise<LightingEffectState>, []>();
    const setLightingEffect = jest.fn().mockResolvedValue(true);

    beforeEach(() => {
      platform.config.addLightingEffectSwitches = true;
      platform.config.waitTimeUpdate = 0;
      getLightingEffect.mockReset().mockResolvedValue(effect);
      setLightingEffect.mockClear();
      Object.assign(tplinkDevice, {
        deviceType: 'bulb',
        model: 'KL430',
        hardwareVersion: '1.0',
        softwareVersion: '1.0.12',
        mac: '001122334455',
        sysInfo: { length: 10 },
        lightingEffect: {
          lightingEffect: effect,
          getLightingEffect,
          setLightingEffect,
        },
      });
    });

    async function createBulb(
      cached?: HomeKitDeviceBulb['homebridgeAccessory']
    ) {
      const bulb = new HomeKitDeviceBulb(
        platform,
        platform.config,
        cached,
        tplinkDevice as Bulb
      );
      await new Promise<void>((resolve) => {
        setImmediate(resolve);
      });
      return bulb.homebridgeAccessory;
    }

    it('runs and stops the stored effect on the same accessory', async () => {
      const accessory = await createBulb();
      expect(accessory.getService(platform.Service.Lightbulb)).toBeDefined();
      const service = accessory.getServiceById(
        platform.Service.Switch,
        'lighting-effect-1234'
      );
      expect(service?.displayName).toBe('Sunrise');
      const on = service?.getCharacteristic(platform.Characteristic.On);
      await on?.handleSetRequest(true);
      expect(setLightingEffect).toHaveBeenNthCalledWith(1, {
        ...effect,
        enable: 1,
      });
      expect(on?.value).toBe(true);
      await on?.handleSetRequest(false);
      expect(setLightingEffect).toHaveBeenNthCalledWith(2, {
        ...effect,
        enable: 0,
      });
      expect(on?.value).toBe(false);
    });

    it('returns the cached value and refreshes it after a read', async () => {
      getLightingEffect.mockResolvedValueOnce({
        ...effect,
        name: '',
        enable: 1,
      });
      const accessory = await createBulb();
      const service = accessory.getService(platform.Service.Switch);
      expect(service?.displayName).toBe('Lighting Effect');
      const on = service?.getCharacteristic(platform.Characteristic.On);
      expect(await on?.handleGetRequest()).toBe(true);
      expect(getLightingEffect).toHaveBeenCalledTimes(1);
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 0);
      });
      expect(on?.value).toBe(false);
    });

    it('reuses the cached switch and removes only that switch when disabled', async () => {
      const accessory = await createBulb();
      const original = accessory.getService(platform.Service.Switch);
      await createBulb(accessory);
      expect(accessory.getService(platform.Service.Switch)).toBe(original);
      const other = accessory.addService(
        platform.Service.Switch,
        'Other',
        'other'
      );
      platform.config.addLightingEffectSwitches = false;
      await createBulb(accessory);
      expect(accessory.services).not.toContain(original);
      expect(accessory.services).toContain(other);
      expect(getLightingEffect).toHaveBeenCalledTimes(2);
    });

    it.each([
      [false, 10],
      [true, 0],
    ])(
      'skips discovery with option %s and length %i',
      async (enabled, length) => {
        platform.config.addLightingEffectSwitches = enabled;
        Object.assign(tplinkDevice, { sysInfo: { length } });
        const accessory = await createBulb();
        expect(getLightingEffect).not.toHaveBeenCalled();
        expect(accessory.getService(platform.Service.Switch)).toBeUndefined();
      }
    );

    it('keeps the lightbulb when no effect is stored or discovery fails', async () => {
      getLightingEffect
        .mockResolvedValueOnce({})
        .mockRejectedValueOnce(new Error('offline'));
      const accessory = await createBulb();
      expect(accessory.getService(platform.Service.Switch)).toBeUndefined();
      await createBulb(accessory);
      expect(accessory.getService(platform.Service.Switch)).toBeUndefined();
      expect(accessory.getService(platform.Service.Lightbulb)).toBeDefined();
    });
  });

  describe('#addAccessory', function () {
    it.skip('should add platformAccessory to #homebridgeAccessories', function () {});
  });

  describe('#configureAccessory', function () {
    platformAccessories.forEach(function (platformAccessory) {
      describe(platformAccessory.displayName, function () {
        it('should add platformAccessory to #configuredAccessories', function () {
          platform.configureAccessory(platformAccessory);

          // eslint-disable-next-line @typescript-eslint/dot-notation
          const hbAccessories = platform['configuredAccessories'];

          expect(hbAccessories).toBeInstanceOf(Map);
          expect(hbAccessories).toHaveProperty('size', 1);
          expect(hbAccessories.get(platformAccessory.UUID)).toBe(
            platformAccessory
          );
        });
      });
    });

    describe('Context Missing', function () {
      it('should add platformAccessory to #configuredAccessories', function () {
        const platformAccessory =
          platformAccessoriesIssues.get('CONTEXT_MISSING');
        platform.configureAccessory(platformAccessory);

        // eslint-disable-next-line @typescript-eslint/dot-notation
        const hbAccessories = platform['configuredAccessories'];

        expect(hbAccessories).toBeInstanceOf(Map);
        expect(hbAccessories).toHaveProperty('size', 1);
        expect(hbAccessories.get(platformAccessory.UUID)).toBe(
          platformAccessory
        );
      });
    });
  });
});
