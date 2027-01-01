import { ConfigParseError, defaultConfig, parseConfig } from '../src/config';

describe('config', function () {
  describe('parseConfig', function () {
    const minimalConfig = {
      platform: 'TplinkSmarthomeApi',
      name: 'tplinkSmarthomeApi',
    };

    const configInvalid = {
      platform: 'TplinkSmarthomeApi',
      name: 'tplinkSmarthomeApi',
      addCustomCharacteristics: 'true',
      inUseThreshold: 'foo',
      switchModels: 'foo',
      discoveryPort: 'foo',
      broadcast: 255,
      pollingInterval: 'foo',
      deviceTypes: [],
      macAddresses: [],
      excludeMacAddresses: [],
      devices: [],
      timeout: 'foo',
      transport: 'foo',
      waitTimeUpdate: 'foo',
    };

    it('should provide defaults with no config options', function () {
      const parsedConfig = parseConfig(minimalConfig);
      expect(parsedConfig).not.toBeNull();
      expect(parsedConfig.addLightingEffectSwitches).toBe(false);

      const parsedDefaultConfig = parseConfig({
        ...defaultConfig,
        name: 'defaultName',
      });
      expect(parsedConfig).toEqual(parsedDefaultConfig);
    });

    it('accepts a boolean for addLightingEffectSwitches', function () {
      expect(
        parseConfig({ ...minimalConfig, addLightingEffectSwitches: true })
          .addLightingEffectSwitches
      ).toBe(true);
    });

    it('rejects a non-boolean for addLightingEffectSwitches', function () {
      expect(() =>
        parseConfig({ ...minimalConfig, addLightingEffectSwitches: 'true' })
      ).toThrow(ConfigParseError);
    });

    it('should throw ConfigParseError with incorrect types', function () {
      expect(() => {
        parseConfig(configInvalid);
      })
        .toThrow(ConfigParseError)
        .toThrow('must be');
    });

    it('should throw ConfigParseError with incorrect devices', function () {
      expect(() => {
        parseConfig({
          devices: [{ host: 123 }],
        });
      })
        .toThrow(ConfigParseError)
        .toThrow('`devices/0/host` must be string');

      expect(() => {
        parseConfig({
          devices: [{ port: 123 }],
        });
      })
        .toThrow(ConfigParseError)
        .toThrow(
          "`devices/0` must have required property 'host'\n`devices/0/port` must be string"
        );

      expect(() => {
        parseConfig({
          devices: [{ badHost: 'host' }],
        });
      })
        .toThrow(ConfigParseError)
        .toThrow("`devices/0` must have required property 'host'");

      expect(() => {
        parseConfig({
          devices: [{ badHost: 'host' }],
        });
      })
        .toThrow(ConfigParseError)
        .toThrow("`devices/0` must have required property 'host'");
    });
  });
});
