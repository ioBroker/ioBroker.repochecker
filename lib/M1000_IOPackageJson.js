'use strict';
/*
    This module is a support module for iobroker.repochecker

    Area checked:   io-package.json
    Numbering   :   1000 - 1999

*/

const compareVersions = require('compare-versions');
const sizeOf = require('image-size');
const Ajv = require('ajv');

const common = require('./common.js');
const config = require('./config.js');
const { STATE_ROLE_RULES, getDeprecatedRoleReplacement } = require('./config_StateRoles.js');

async function getIOPackageJson(context) {
    console.log('[init] getting io-package.json');

    const ioPackageJson = await common.getFile(context, '/io-package.json');
    context.ioPackageJson = ioPackageJson;
    if (typeof context.ioPackageJson === 'string') {
        try {
            context.ioPackageJson = JSON.parse(context.ioPackageJson);
        } catch (e) {
            context.errors.push(`[E1000] Cannot parse io-package.json: ${e}`);
        }
    }
    return context;
}

const recommendedJsControllerVersion = '6.0.11';
let requiredJsControllerVersion = '6.0.11';

const recommendedAdminVersion = '7.6.20';
let requiredAdminVersion = '7.6.17'; // set to 6.17.14 if jsonConfig is used
const adaptersAllowedToUseNondeletable = [];
const generallyAllowedNotificationScopes = [];
const excludedNewsTranslationLanguages = new Set(['zh-cn']);

const blacklistIOPackageJson = {
    $schema: {
        msg: 'Please remove "$schema" from io-package.json. You may set schema at your IDE to add edit-support.',
        err: true,
    },
    installedFrom: {
        msg: '"installedFrom" is invalid at io-package.json. Please remove.',
        err: true,
    },
    'common.installedFrom': {
        msg: '"common.installedFrom" is invalid. Please remove from io-package.json.',
        err: true,
    },
    'common.main': {
        msg: '"common.main" is deprecated and ignored. Please remove from io-package.json. Executable is defined by entry "main" at package.json.',
        err: false,
    },
    // 'common.materialize': {
    //     msg: '"common.materialize" is deprecated for admin >= 5 at io-package.json. Please use property "adminUI".',
    //     err: false,
    // },
    // 'common.materializeTab': {
    //     msg: '"common.materializeTab" is deprecated for admin >= 5 at io-package.json. Please use property "adminUI".',
    //     err: false,
    // },
    'common.noConfig': {
        msg: '"common.noConfig" is deprecated for admin >= 5 at io-package.json. Please use property "adminUI.config":"none".',
        err: false,
    },
    'common.singleton': {
        msg: '"common.singleton" detected for non onlyWWW adapter. Is this really desired?',
        err: false,
        suggestion: true,
        condition: {
            onlyWWW: false,
        },
    },
    'common.singletonHost': {
        msg: '"common.singletonHost" detected for non onlyWWW adapter. Is this really desired?',
        err: false,
        suggestion: true,
        condition: {
            onlyWWW: false,
        },
    },
    'common.subscribe': {
        msg: '"common.subscribe" will be removed with js-controller >= 6. Please remove from io-package.json and adapt code if required.',
        err: true,
    },
    'common.title': {
        msg: '"common.title" is deprecated and replaced by "common.titleLang". Please remove from io-package.json.',
        err: false,
    },
    'common.wakeup': {
        msg: '"common.wakeup" is deprecated and ignored. Please remove from io-package.json.',
        err: true,
    },
    'common.adminTab.fa-icon': {
        msg: '"common.adminTab.fa-icon" is deprecated and ignored. Please remove from io-package.json.',
        err: true,
    },
};

const instanceObjectValidTypes = [
    'state',
    'channel',
    'device',
    'enum',
    'host',
    'adapter',
    'instance',
    'meta',
    'config',
    'script',
    'user',
    'group',
    'chart',
    'folder',
    'schedule',
    'design',
];
const instanceObjectStateTypes = [
    'array',
    'boolean',
    'file',
    'json',
    'mixed',
    'multistate',
    'number',
    'object',
    'string',
];

function getNativeForChecks(ioPackageJson) {
    if (!ioPackageJson.native || typeof ioPackageJson.native !== 'object' || Array.isArray(ioPackageJson.native)) {
        return {};
    }

    if (ioPackageJson.common?.mode !== 'extension') {
        return ioPackageJson.native;
    }

    const nativeForChecks = { ...ioPackageJson.native };
    delete nativeForChecks.webInstance;
    return nativeForChecks;
}

function doesValueMatchStateType(value, stateType) {
    if (value === undefined) {
        return true;
    }
    if (stateType === 'mixed' || stateType === 'multistate') {
        return true;
    }
    if (stateType === 'array') {
        if (typeof value !== 'string') {
            return false;
        }
        try {
            return Array.isArray(JSON.parse(value));
        } catch {
            return false;
        }
    }
    if (stateType === 'boolean') {
        return typeof value === 'boolean';
    }
    if (stateType === 'number') {
        return typeof value === 'number';
    }
    if (stateType === 'string' || stateType === 'file' || stateType === 'json') {
        return typeof value === 'string';
    }
    if (stateType === 'object') {
        return value !== null && typeof value === 'object' && !Array.isArray(value);
    }
    return true;
}

function isReadmeOrLicenseFile(path) {
    if (!path || typeof path !== 'string') {
        return false;
    }
    const normalized = path.replace(/^\/+/, '').toLowerCase();
    return normalized === 'readme.md' || normalized === 'license' || normalized === 'license.md';
}

function isCurrentRepositoryReadmeOrLicenseLink(context, link) {
    if (!link || typeof link !== 'string' || !context?.repository) {
        return false;
    }
    try {
        const parsedUrl = new URL(link);
        const host = parsedUrl.hostname.toLowerCase();
        const pathParts = parsedUrl.pathname
            .split('/')
            .map(part => decodeURIComponent(part))
            .filter(Boolean);
        const [owner, repo] = context.repository.toLowerCase().split('/');

        if (host === 'github.com') {
            if (pathParts.length < 5) {
                return false;
            }
            const [urlOwner, urlRepo, segment] = pathParts;
            if (urlOwner.toLowerCase() !== owner || urlRepo.toLowerCase() !== repo || segment !== 'blob') {
                return false;
            }
            return isReadmeOrLicenseFile(pathParts.slice(4).join('/'));
        }

        if (host === 'raw.githubusercontent.com') {
            if (pathParts.length < 4) {
                return false;
            }
            const [urlOwner, urlRepo] = pathParts;
            if (urlOwner.toLowerCase() !== owner || urlRepo.toLowerCase() !== repo) {
                return false;
            }
            return isReadmeOrLicenseFile(pathParts.slice(3).join('/'));
        }
    } catch {
        return false;
    }

    return false;
}

async function validateIOPackageSchema(context) {
    common.debug('[schema] validating io-package.json against schema');

    try {
        // Download the schema
        const schemaUrl = config.schemaUrls['io-package'];
        common.debug(`Downloading schema from ${schemaUrl}`);

        const schemaData = await common.downloadURL(context, schemaUrl, false);
        if (!schemaData) {
            context.warnings.push(`[W1107] Could not download ${schemaUrl} for validation of io-package.json`);
            return context;
        }

        const schema = JSON.parse(schemaData);

        // Initialize AJV validator
        // @ts-expect-error not constructable - but working
        const ajv = new Ajv({ allErrors: true, verbose: true, strictTypes: false });
        const validate = ajv.compile(schema);

        // Validate io-package.json against schema
        const valid = validate(context.ioPackageJson);

        if (valid) {
            context.checks.push('io-package.json validates against schema');
        } else {
            // Log individual validation errors
            if (validate.errors) {
                for (const error of validate.errors) {
                    common.debug(`Schema validation error block:\n ${JSON.stringify(error)}`);

                    const path = error.instancePath || 'root';
                    const message = error.message;

                    // Create a concise, developer-friendly error message
                    let errorMsg;
                    if (error.keyword === 'required') {
                        errorMsg = `Missing required property "${error.params.missingProperty}" in ${path || 'io-package.json'}`;
                    } else if (error.keyword === 'additionalProperties') {
                        errorMsg = `Unknown property "${error.params.additionalProperty}" in ${path}`;
                    } else if (error.keyword === 'type') {
                        errorMsg = `Property "${path}" should be ${error.params.type}`;
                    } else if (error.keyword === 'enum') {
                        const allowedValues = error.params.allowedValues ?? [];
                        const displayValues =
                            allowedValues.length > 5
                                ? `${allowedValues.slice(0, 5).join(', ')}, ...`
                                : allowedValues.join(', ');
                        errorMsg = `Property "${path}" should be one of: ${displayValues}`;
                    } else {
                        errorMsg = `Property "${path}" ${message}`;
                    }

                    if (errorMsg != 'Unknown property "schemas" in root' ) {
                        context.errors.push(`[E1105] io-package.json schema validation error: ${errorMsg}`);
                    }
                }
            } else {
                context.errors.push('[E1105] io-package.json does not validate against schema');
            }
        }
    } catch (error) {
        common.debug(`Schema validation error: ${error.message}`);
        context.errors.push(`[E1108] io-package.json schema validation failed: ${error.message}`);
    }

    return context;
}

function checkNotificationsTranslations(obj, allowedLanguages) {
    if (!obj || typeof obj !== 'object') {
        return false;
    }
    if (Array.isArray(obj)) {
        return obj.some(item => checkNotificationsTranslations(item, allowedLanguages));
    }
    for (const key of Object.keys(obj)) {
        if (key === 'name' || key === 'description') {
            const value = obj[key];
            if (!value || typeof value !== 'object' || Array.isArray(value)) {
                return true;
            }
            const missingLang = common.checkLanguages(value, allowedLanguages);
            if (missingLang.length) {
                return true;
            }
        } else if (checkNotificationsTranslations(obj[key], allowedLanguages)) {
            return true;
        }
    }
    return false;
}

function checkNotificationScopes(notifications, adapterName, allowedScopes) {
    const normalizedAdapterName = adapterName.toLowerCase();
    const normalizedAllowedScopes = new Set(allowedScopes.map(scope => scope.toLowerCase()));

    const missingScopeNotifications = [];
    const unsupportedScopeNotifications = [];

    for (let i = 0; i < notifications.length; i++) {
        const notification = notifications[i];
        if (!notification || typeof notification !== 'object' || Array.isArray(notification)) {
            continue;
        }

        if (!Object.prototype.hasOwnProperty.call(notification, 'scope')) {
            missingScopeNotifications.push(i);
            continue;
        }

        const normalizedScope =
            typeof notification.scope === 'string' ? notification.scope.toLowerCase() : String(notification.scope);
        if (normalizedScope !== normalizedAdapterName && !normalizedAllowedScopes.has(normalizedScope)) {
            unsupportedScopeNotifications.push({ index: i, scope: notification.scope });
        }
    }

    return { missingScopeNotifications, unsupportedScopeNotifications };
}

/**
 * Collect news entries where non-English language text equals the English text.
 *
 * @param {Record<string, Record<string, string>>} news common.news object from io-package.json
 * @returns {Record<string, string[]>} Object with language keys and affected version arrays
 */
function getUntranslatedNewsByLanguage(news) {
    const untranslatedNewsByLanguage = {};
    Object.keys(news).forEach(version => {
        const newsEntry = news[version];
        if (!newsEntry || typeof newsEntry !== 'object' || Array.isArray(newsEntry)) {
            return;
        }
        const englishText = newsEntry.en;
        if (typeof englishText !== 'string') {
            return;
        }
        Object.entries(newsEntry).forEach(([language, translation]) => {
            if (language === 'en' || excludedNewsTranslationLanguages.has(language)) {
                return;
            }
            if (typeof translation === 'string' && translation === englishText) {
                const versions = untranslatedNewsByLanguage[language] || [];
                versions.push(version);
                untranslatedNewsByLanguage[language] = versions;
            }
        });
    });
    return untranslatedNewsByLanguage;
}

/**
 * Determine the newest release from a common.news object using semver ordering.
 *
 * @param {Record<string, Record<string, string>>} news common.news object from io-package.json
 * @returns {string | undefined} the highest version found, or undefined if none is valid
 */
function getNewestNewsVersion(news) {
    let newestVersion;
    Object.keys(news).forEach(version => {
        try {
            if (newestVersion === undefined || compareVersions.compareVersions(version, newestVersion) > 0) {
                newestVersion = version;
            }
        } catch {
            // ignore malformed version strings, they are reported by E1075
        }
    });
    return newestVersion;
}

/**
 * Collect languages whose news translations are significantly shorter than the English text.
 * A translation counts as "too short" if it is more than 40% shorter than the English original.
 *
 * @param {Record<string, Record<string, string>>} news common.news object from io-package.json
 * @returns {Record<string, string[]>} Object with language keys and affected version arrays
 */
function getShortNewsTranslationLanguages(news) {
    const shortNewsByLanguage = {};
    Object.keys(news).forEach(version => {
        const newsEntry = news[version];
        if (!newsEntry || typeof newsEntry !== 'object' || Array.isArray(newsEntry)) {
            return;
        }
        const englishText = newsEntry.en;
        if (typeof englishText !== 'string' || englishText.length === 0) {
            return;
        }
        Object.entries(newsEntry).forEach(([language, translation]) => {
            if (language === 'en' || excludedNewsTranslationLanguages.has(language)) {
                return;
            }
            if (typeof translation === 'string' && translation.length < englishText.length * 0.6) {
                const versions = shortNewsByLanguage[language] || [];
                versions.push(version);
                shortNewsByLanguage[language] = versions;
            }
        });
    });
    return shortNewsByLanguage;
}

async function checkIOPackageJson(context) {
    console.log('\n[E1000 - E1999] checking io-package.json');

    let encryptedNativeHasDotIds = false;

    if (!context.ioPackageJson.native) {
        context.errors.push('[E1001] io-package.json must have at least empty "native" attribute');
    } else {
        context.checks.push('"native" found in io-package.json');
        const nativeForChecks = getNativeForChecks(context.ioPackageJson);

        // Generic check for potential credentials that should have a counterpart in encryptedNative/protectedNative
        const suspiciousPhrases = [
            '^.*api.?key$',
            '^.*credential$',
            '^pass$',
            '^.*passwd$',
            '^.*password$',
            '^.*passwort$',
            '^.*pin$',
            '^private.*',
            '^private_pw$',
            '^psk$',
            '^pwd$',
            '^.*secret$',
            '^.*token$',
        ];

        // let suspiciousKeys = Object.keys(context.ioPackageJson.native) || [];
        // suspiciousKeys = suspiciousKeys.filter(key => suspiciousPhrases.includes(key.toLowerCase()));

        const regex = new RegExp(suspiciousPhrases.join('|'), 'i');
        const nativeKeys = Object.keys(nativeForChecks) || [];

        let suspiciousKeys = nativeKeys.filter(key => regex.test(key.toLowerCase()));
        common.debug(`Suspicious key test: native: ${nativeKeys}`);
        common.debug(`Suspicious key test: suspiciousKeys (unfiltered): ${suspiciousKeys}`);
        if (suspiciousKeys.length) {
            suspiciousKeys = suspiciousKeys.filter(key => typeof nativeForChecks[key] !== 'boolean');
            common.debug(`Suspicious key test: suspiciousKeys (filtered): ${suspiciousKeys}`);
        }
        if (suspiciousKeys.length) {
            const missingProtected = context.ioPackageJson.protectedNative
                ? suspiciousKeys.filter(
                      key => !context.ioPackageJson.protectedNative.includes(key),
                  )
                : [...suspiciousKeys];
            context.reportedMissingProtectedNativeKeys = missingProtected;
            if (missingProtected.length) {
                context.warnings.push(
                    `[W1073] Potential sensitive data "${missingProtected.join()}" not listed at "protectedNative" in io-package.json`,
                );
            }

            const missingEncrypted = context.ioPackageJson.encryptedNative
                ? suspiciousKeys.filter(
                      key => !context.ioPackageJson.encryptedNative.includes(key),
                  )
                : [...suspiciousKeys];
            context.reportedMissingEncryptedNativeKeys = missingEncrypted;
            if (missingEncrypted.length) {
                context.warnings.push(
                    `[W1074] Potential sensitive data "${missingEncrypted.join(', ')}" not listed at "encryptedNative" in io-package.json`,
                );
            }
        }

        let valid = true;
        if (context.ioPackageJson.encryptedNative && !Array.isArray(context.ioPackageJson.encryptedNative)) {
            context.errors.push(`[E1098] "encryptedNative" must be an array at io-package.json`);
            valid = false;
        }

        if (context.ioPackageJson.protectedNative && !Array.isArray(context.ioPackageJson.protectedNative)) {
            context.errors.push(`[E1099] "protectedNative" must be an array at io-package.json`);
            valid = false;
        }

        if (valid) {
            for (const key of context.ioPackageJson.encryptedNative || []) {
                if (!(context.ioPackageJson.protectedNative && context.ioPackageJson.protectedNative.includes(key))) {
                    context.warnings.push(
                        `[W1093] Encrypted native "${key}" should be listed at "protectedNative" in io-package.json`,
                    );
                }
            }

            // for (const key of context.ioPackageJson.protectedNative || []) {
            //     if (!(context.ioPackageJson.encryptedNative && context.ioPackageJson.encryptedNative.includes(key))) {
            //         context.warnings.push(
            //             `[S1094] Consider adding protected native "${key}" to "encryptedNative" in io-package.json`,
            //         );
            //     }
            // }

            for (const key of [
                ...new Set([
                    ...(context.ioPackageJson.protectedNative || []),
                    ...(context.ioPackageJson.encryptedNative || []),
                ]),
            ]) {
                if (nativeForChecks[key] === undefined) {
                    // Check if the key contains a dot, indicating an array element path
                    if (key.includes('.')) {
                        if (
                            Array.isArray(context.ioPackageJson.encryptedNative) &&
                            context.ioPackageJson.encryptedNative.includes(key)
                        ) {
                            // encryptedNative dot key: supported since js-controller 7.0.7
                            encryptedNativeHasDotIds = true;
                        } else {
                            // protectedNative-only dot key: not yet supported
                            context.warnings.push(`[W1103] Encryption of array elements "${key}" is not yet available`);
                        }
                    } else {
                        context.warnings.push(
                            `[W1095] Protected or encrypted element "${key}" should be listed at "native" in io-package.json`,
                        );
                    }
                }
            }
        } // if (valid)

        // Check for example/template keys that should be removed
        // Note: actual error E5040 is raised in M5000_Code.js after checking if the keys are used in admin UI files
        const exampleKeys = ['option1', 'option2'];
        context.nativeExampleKeys = exampleKeys.filter(key =>
            Object.prototype.hasOwnProperty.call(nativeForChecks, key),
        );
    }

    if (!context.ioPackageJson.common) {
        context.errors.push('[E1002] io-package.json must have common object');
        return context;
    }
    context.checks.push('"common" found in io-package.json');

    // Validate io-package.json against its schema
    await validateIOPackageSchema(context);

    if (!context.ioPackageJson.common.name || context.ioPackageJson.common.name !== context.adapterName.toLowerCase()) {
        context.errors.push(
            `[E1003] "common.name" in io-package.json must be equal to "${context.adapterName.toLowerCase()}'". Now is ${context.ioPackageJson.common.name}`,
        );
    } else {
        context.checks.push('"common.name" is valid in io-package.json');
    }

    if (context.ioPackageJson.common.materialize) {
        if (context.ioPackageJson.common.adminUI && context.ioPackageJson.common.adminUI.config) {
            context.warnings.push(
                '[W1087] "common.materialize" replaced by property "common.adminUI.config" at io-package.json. Please remove.',
            );
        } else {
            context.warnings.push(
                '[W1078] "common.materialize" is deprecated for admin >= 5 at io-package.json. Please use property "common.adminUI.config".',
            );
        }
    } else {
        context.checks.push('"common.materialize" does not exist in io-package.json');
    }

    if (context.ioPackageJson.common.materializeTab) {
        if (context.ioPackageJson.common.adminUI && context.ioPackageJson.common.adminUI.tab) {
            context.warnings.push(
                '[W1088] "common.materializeTab" replaced by property "common.adminUI.tab" at io-package.json. Please remove.',
            );
        } else {
            context.warnings.push(
                '[W1079] "common.materializeTab" is deprecated for admin >= 5 at io-package.json. Please use property "common.adminUI.tab".',
            );
        }
    } else {
        context.checks.push('"common.materializeTab" does not exist in io-package.json');
    }

    if (context.ioPackageJson.common.jsonConfig) {
        if (context.ioPackageJson.common.adminUI) {
            context.warnings.push(
                '[W1109] "common.jsonConfig" replaced by "common.adminUI.config:json" at io-package.json. Please remove.',
            );
        } else {
            context.errors.push(
                '[E1110] "common.jsonConfig" is deprecated and must be replaced by "common.adminUI.config:json" configuration at io-package.json.',
            );
        }
    } else {
        context.checks.push('"common.jsonConfig" does not exist in io-package.json');
    }

    if (!context.ioPackageJson.common.titleLang) {
        context.errors.push('[E1004] No "common.titleLang" found in io-package.json');
    } else {
        context.checks.push('"common.titleLang" found in io-package.json');

        if (typeof context.ioPackageJson.common.titleLang !== 'object') {
            context.errors.push(
                `[E1005] "common.titleLang" must be an object. Now: ${JSON.stringify(context.ioPackageJson.common.titleLang)}`,
            );
        } else {
            let missingLang = common.checkLanguages(
                context.ioPackageJson.common.titleLang,
                context.cfg.requiredLanguages,
            );
            if (missingLang.length) {
                context.errors.push(
                    `[E1026] Missing mandatory translation into ${missingLang.join()} of "common.titleLang" in io-package.json.`,
                );
            }

            missingLang = common.checkLanguages(context.ioPackageJson.common.titleLang, context.cfg.allowedLanguages);
            missingLang = missingLang.filter(lang => !context.cfg.requiredLanguages.includes(lang));
            if (missingLang.length) {
                missingLang = [...new Set(missingLang)]; // make unique
                context.warnings.push(
                    `[W1027] Missing suggested translation into ${missingLang.join()} of "common.titleLang" in io-package.json.`,
                );
            }
        }

        Object.keys(context.ioPackageJson.common.titleLang).forEach(lang => {
            const text = context.ioPackageJson.common.titleLang[lang];
            if (text.match(/iobroker/i)) {
                context.errors.push(
                    `[E1006] "common.titleLang" must not have ioBroker in the name. It is clear, for what this adapter was created. Now: ${JSON.stringify(context.ioPackageJson.common.titleLang)}`,
                );
            } else {
                context.checks.push('"common.titleLang" has no ioBroker in it in io-package.json');
            }

            if (text.match(/\sadapter|adapter\s/i)) {
                context.warnings.push(
                    `[W1028] "common.titleLang" should not contain word "adapter" in the name. It is clear, that this is adapter. Now: ${JSON.stringify(context.ioPackageJson.common.titleLang)}`,
                );
            } else {
                context.checks.push('"common.titleLang" has no "adapter" in it in io-package.json');
            }
        });
    }

    if (!context.ioPackageJson.common.version) {
        context.errors.push('[E1007] No "common.version" found in io-package.json');
    } else {
        context.checks.push('"common.version" found in io-package.json');

        if (!context.packageJson || context.ioPackageJson.common.version !== context.packageJson.version) {
            context.errors.push('[E1018] Versions in package.json and in io-package.json are different');
        } else {
            context.checks.push('"common.version" is equal in package.json adn in io-package.json');
        }
    }

    // TODO - check format of version to be xx.xx.xx[-text.nn]

    if (!context.ioPackageJson.common.desc) {
        context.errors.push('[E1008] No "common.desc" found in io-package.json');
    } else {
        context.checks.push('"common.desc" found in io-package.json');

        if (typeof context.ioPackageJson.common.desc !== 'object') {
            context.errors.push(
                `[E1009] "common.desc" in io-package.json must be an object for many languages. Found only "${context.ioPackageJson.common.desc}"`,
            );
        } else {
            let missingLang = common.checkLanguages(context.ioPackageJson.common.desc, context.cfg.requiredLanguages);
            if (missingLang.length) {
                context.errors.push(
                    `[E1033] Missing mandatory translation into ${missingLang.join()} of "common.desc" in io-package.json.`,
                );
            }

            missingLang = common.checkLanguages(context.ioPackageJson.common.desc, context.cfg.allowedLanguages);
            missingLang = missingLang.filter(lang => !context.cfg.requiredLanguages.includes(lang));
            if (missingLang.length) {
                missingLang = [...new Set(missingLang)]; // make unique
                context.warnings.push(
                    `[W1034] Missing suggested translation into ${missingLang.join()} of "common.desc" in io-package.json.`,
                );
            }
        }
    }

    // TODO - report unknown languages

    if (!context.ioPackageJson.common.keywords) {
        context.errors.push(
            '[E1069] "common.keywords" must be an array within io-package.json and contain some useful keywords',
        );
    } else {
        const forbiddenKeywords = ['iobroker', 'adapter', 'smart home'];
        if (!Array.isArray(context.ioPackageJson.common.keywords)) {
            context.errors.push(
                '[E1069] "common.keywords" must be an array within io-package.json and contain some useful keywords',
            );
        } else if (context.ioPackageJson.common.keywords.length === 0) {
            context.errors.push(
                '[E1069] "common.keywords" must be an array within io-package.json and contain some useful keywords',
            );
        } else if (
            forbiddenKeywords.filter(keyword =>
                context.ioPackageJson.common.keywords.map(k => k.toLowerCase()).includes(keyword),
            ).length > 0
        ) {
            context.errors.push(
                `[E1068] "common.keywords" must not contain "${forbiddenKeywords.join(', ')}" io-package.json`,
            );
        }

        context.checks.push('"common.keywords" found in io-package.json');
    }

    if (!context.ioPackageJson.common.icon) {
        context.errors.push('[E1010] Icon not found in the io-package.json');
    } else {
        context.checks.push('"common.icon" found in io-package.json');
    }

    if (!context.ioPackageJson.common.extIcon) {
        context.errors.push('[E1011] extIcon not found in the io-package.json');
    } else {
        context.checks.push('"common.extIcon" found in io-package.json');

        // extract icon name
        let fileName = context.ioPackageJson.common.extIcon;
        let pos = fileName.indexOf('?');

        if (pos !== -1) {
            fileName = fileName.substring(0, pos);
        }
        pos = fileName.lastIndexOf('/');
        fileName = fileName.substring(pos + 1, fileName.length);

        if (fileName !== context.ioPackageJson.common.icon) {
            context.errors.push('[E1012] extIcon must be the same as an icon but with github path.');
        } else {
            context.checks.push('"common.extIcon" has same path as repo in io-package.json.');
        }
    }

    const hasTypeScriptMainEntry = context.packageJson?.main?.endsWith('.ts');
    if (!context.ioPackageJson.common.onlyWWW && hasTypeScriptMainEntry) {
        if (context.ioPackageJson.common.compact === undefined || context.ioPackageJson.common.compact === true) {
            context.errors.push(
                '[E1143] package.json "main" points to a TypeScript file. Please set "common.compact": false in io-package.json.',
            );
        } else {
            context.checks.push('"common.compact" found in io-package.json');
        }
    } else if (!context.ioPackageJson.common.compact && !context.ioPackageJson.common.onlyWWW) {
        if (context.ioPackageJson.common.compact === undefined) {
            context.warnings.push(
                '[W1013] Please test whether adapter can support compact mode, if not set "common.compact:false" at io-package.json.',
            );
        } else {
            context.warnings.push('[S1039] Please evaluate whether adapter can be modified to support compact mode.');
        }
    } else if (!context.ioPackageJson.common.onlyWWW) {
        context.checks.push('"common.compact" found in io-package.json');
    }

    // TODO compact ignored for onlyWW and so it cpould be suggested to be removed

    if (
        context.ioPackageJson.common.noConfig &&
        context.ioPackageJson.common.adminUI &&
        context.ioPackageJson.common.adminUI.config !== 'none'
    ) {
        context.errors.push('[E1014] "common.noConfig=true" requires "common.adminUI.config" to be set to "none"');
    }

    if (
        context.ioPackageJson.common.adminUI?.config === 'none' &&
        context.ioPackageJson.native &&
        Object.keys(getNativeForChecks(context.ioPackageJson)).length > 0
    ) {
        context.warnings.push(
            '[W1113] "native" config object will not be used when "common.adminUI.config" is set to "none". Please remove native properties from io-package.json.',
        );
    }
    if (
        !context.ioPackageJson.common.materialize &&
        !(context.ioPackageJson.common.adminUI && context.ioPackageJson.common.adminUI.config === 'json') &&
        !(context.ioPackageJson.common.adminUI && context.ioPackageJson.common.adminUI.config === 'materialize') &&
        !(context.ioPackageJson.common.adminUI && context.ioPackageJson.common.adminUI.config === 'html') &&
        !(context.ioPackageJson.common.adminUI && context.ioPackageJson.common.adminUI.config === 'none')
    ) {
        context.errors.push(
            '[E1029] Admin support not specified. Please add "common.adminUI.config = json|materialize|html|none"',
        );
    } else {
        context.checks.push('"common.materialize" or valid "common.adminUI.config:xxx" found in io-package.json');
    }

    if (context.ioPackageJson.common.license) {
        context.warnings.push(
            '[W1081] "common.license" in io-package.json is deprecated. Please define object "common.licenseInformation"',
        );
    }

    if (!context.ioPackageJson.common.licenseInformation) {
        if (!context.ioPackageJson.common.license) {
            context.errors.push('[E1015] "common.licenseInformation" not found in io-package.json');
        }
    } else {
        context.checks.push('"common.licenseInformation" found in io-package.json');

        if (context.ioPackageJson.common.license) {
            context.errors.push(
                '[E1082] Please remove "common.license" from io-package.json as "common.licenseInformation" is declared.',
            );
        }

        // check if license valid
        if (!context.ioPackageJson.common.licenseInformation.license) {
            context.errors.push('[E1083] "common.licenseInformation.license" is missing');
        } else if (!context.cfg.allowedLicenses.includes(context.ioPackageJson.common?.licenseInformation?.license)) {
            context.errors.push(
                '[E1016] No SPDX license found at "common.licenseInformation". Please use one of listed here: https://spdx.org/licenses/',
            );
        } else {
            context.checks.push('"common.licenseInformation" is valid in io-package.json');
        }

        // check if type is valid
        if (
            !['free', 'paid', 'commercial', 'limited'].includes(context.ioPackageJson.common?.licenseInformation?.type)
        ) {
            context.errors.push('[E1070] "common.licenseInformation.type" is invalid. Select valid type (e.g. free)');
        } else {
            context.checks.push('"common.licenseInformation.type" is valid in io-package.json');

            const licenseInformationLink = context.ioPackageJson.common?.licenseInformation?.link;
            if (
                ['paid', 'commercial', 'limited'].includes(context.ioPackageJson.common?.licenseInformation?.type) &&
                !licenseInformationLink
            ) {
                context.warnings.push('[W1071] "common.licenseInformation.link" is required for non-free adapters');
            } else if (licenseInformationLink) {
                context.checks.push('"common.licenseInformation.link" is valid in io-package.json');

                if (isCurrentRepositoryReadmeOrLicenseLink(context, licenseInformationLink)) {
                    context.warnings.push(
                        '[W1137] "common.licenseInformation.link" should not point to this repository\'s README.md or LICENSE file',
                    );
                }

                if (!((await common.downloadURL(context, licenseInformationLink, false)) || '').trim()) {
                    context.warnings.push('[W1138] "common.licenseInformation.link" should point to a readable URL');
                } else {
                    context.checks.push('"common.licenseInformation.link" points to a readable URL');
                }
            }
        }

        if (
            !context.packageJson ||
            context.ioPackageJson.common?.licenseInformation?.license !== context.packageJson.license
        ) {
            context.errors.push('[E1017] Licenses in package.json and in io-package.json are different');
        } else {
            context.checks.push('"common.licenseInformation.license" is equal in package.json and in io-package.json');
        }
    }

    if (!context.ioPackageJson.common.mode) {
        context.errors.push('[E1065] "common.mode" not found in io-package.json');
    } else {
        context.checks.push('"common.mode" found in io-package.json');

        if (!context.cfg.allowedModes[context.ioPackageJson.common.mode]) {
            context.errors.push(
                `[E1066] "common.mode: ${context.ioPackageJson.common.mode}" is unknown in io-package.json.`,
            );
        } else {
            context.checks.push('"common.mode" has known mode in io-package.json');

            if (context.ioPackageJson.common.onlyWWW && context.ioPackageJson.common.mode !== 'none') {
                context.errors.push('[E1064] onlyWWW should have common.mode "none" in io-package.json');
            }

            if (context.ioPackageJson.common.mode === 'schedule' && !context.ioPackageJson.common.schedule) {
                context.errors.push(
                    '[E1067] scheduled adapters must have "common.schedule" property in io-package.json',
                );
            }

            // Check schedule attribute - not supported for daemon adapters
            if (context.ioPackageJson.common.mode === 'daemon' && context.ioPackageJson.common.schedule !== undefined) {
                if (context.ioPackageJson.common.schedule === '') {
                    context.warnings.push(
                        '[S1114] "common.schedule" is unused for daemon adapters. Please remove the attribute from io-package.json.',
                    );
                } else {
                    context.warnings.push(
                        '[W1114] "common.schedule" is not supported for daemon adapters and should be removed from io-package.json.',
                    );
                }
            }

            if (
                context.ioPackageJson.common.mode === 'extension' &&
                !context.ioPackageJson.common.dependencies.find(dep => Object.keys(dep).find(attr => attr === 'web'))
            ) {
                context.errors.push(
                    '[E1092] extension adapters must list web adapter as dependency in io-package.json',
                );
            }

            // Check allowInit attribute - only useful for scheduled adapters
            if (
                context.ioPackageJson.common.mode !== 'schedule' &&
                context.ioPackageJson.common.allowInit !== undefined
            ) {
                if (context.ioPackageJson.common.allowInit === true) {
                    context.warnings.push(
                        '[W1104] allowInit is only used with scheduled adapters and should be removed',
                    );
                } else if (context.ioPackageJson.common.allowInit === false) {
                    context.warnings.push(
                        '[S1104] allowInit is only used with scheduled adapters and should be removed',
                    );
                }
            }
        }
    }

    if (!context.ioPackageJson.common.type) {
        context.errors.push('[E1019] No type found in io-package.json');
    } else {
        context.checks.push('"common.type" found in io-package.json');

        if (!context.cfg.allowedTypes[context.ioPackageJson.common.type]) {
            context.errors.push('[E1020] Unknown type found in io-package.json');
        } else {
            context.checks.push('"common.type" has known type in io-package.json');
        }
    }

    if (!context.ioPackageJson.common.authors) {
        context.errors.push('[E1021] No authors found in io-package.json');
    } else {
        context.checks.push('"common.authors" found in io-package.json');

        if (!(context.ioPackageJson.common.authors instanceof Array)) {
            context.errors.push('[E1022] authors must be an Array in io-package.json');
        } else {
            context.checks.push('"common.authors" is array in io-package.json');
        }

        if (!context.ioPackageJson.common.authors.length) {
            context.errors.push('[E1023] Authors may not be empty in io-package.json');
        } else {
            context.checks.push('"common.authors" is not empty in io-package.json');
        }
    }

    if (context.ioPackageJson.common.localLink) {
        context.warnings.push(
            '[W1072] "common.localLink" in io-package.json is deprecated. Please define object "common.localLinks": { "_default": "..." }',
        );
    } else {
        context.checks.push('No "common.localLink" found in io-package.json');
    }

    if (!context.ioPackageJson.common.news) {
        context.errors.push('[E1030] No "common.news" found in io-package.json');
    } else {
        context.checks.push('"common.news" found in io-package.json');

        if (Object.keys(context.ioPackageJson.common.news).length > 20) {
            context.errors.push(
                '[E1031] Too many "common.news" found in io-package.json. Must be less than 20. Please remove old news.',
            );
        } else if (Object.keys(context.ioPackageJson.common.news).length > 7) {
            context.warnings.push(
                '[W1032] Many "common.news" found in io-package.json. Repository builder will truncate at 7 news. Please remove old news.',
            );
        }

        Object.keys(context.ioPackageJson.common.news).forEach(version => {
            if (!compareVersions.validateStrict(version)) {
                context.errors.push(`[E1075] Release "${version}" at "common.news" in io-package.json is malformed.`);
            }
        });

        if (!context.ioPackageJson.common.news[context.ioPackageJson.common.version]) {
            if (!common.isAlphaVersion(context.ioPackageJson.common.version)) {
                context.errors.push(
                    `[E1036] No "common.news" found for actual version ${context.ioPackageJson.common.version} in io-package.json`,
                );
            }
        }

        let missingLang = [];
        Object.keys(context.ioPackageJson.common.news).forEach(version => {
            missingLang = missingLang.concat(
                common.checkLanguages(context.ioPackageJson.common.news[version], context.cfg.requiredLanguages),
            );
        });
        if (missingLang.length) {
            missingLang = [...new Set(missingLang)]; // make unique
            context.errors.push(
                `[E1045] Missing mandatory translation into ${missingLang.join()} of some "common.news" in io-package.json.`,
            );
        }

        const untranslatedNewsByLanguage = getUntranslatedNewsByLanguage(context.ioPackageJson.common.news);
        const untranslatedLanguages = Object.keys(untranslatedNewsByLanguage).sort();
        // Only report when more than two languages are identical to the English text,
        // but always report if German (de) is identical to English.
        if (untranslatedLanguages.length > 2 || untranslatedLanguages.includes('de')) {
            const untranslatedDetails = untranslatedLanguages
                .map(language => `${language}(${untranslatedNewsByLanguage[language].sort().join(', ')})`)
                .join('; ');
            const newestVersion = getNewestNewsVersion(context.ioPackageJson.common.news);
            const newestAffected =
                newestVersion !== undefined &&
                untranslatedLanguages.some(language => untranslatedNewsByLanguage[language].includes(newestVersion));
            if (newestAffected) {
                // The newest release is affected - this is an error.
                context.errors.push(
                    `[E1144] Untranslated "common.news" entries detected (identical to English text): ${untranslatedDetails}.`,
                );
            } else {
                // Only older releases are affected - log a single warning.
                context.warnings.push(
                    `[W1144] Untranslated "common.news" entries detected (identical to English text): ${untranslatedDetails}.`,
                );
            }
        }

        // Warn (once) if more than two languages have news translations significantly shorter than the English text.
        const shortNewsByLanguage = getShortNewsTranslationLanguages(context.ioPackageJson.common.news);
        const shortNewsLanguages = Object.keys(shortNewsByLanguage).sort();
        if (shortNewsLanguages.length > 2) {
            const shortNewsDetails = shortNewsLanguages
                .map(language => `${language}(${shortNewsByLanguage[language].sort().join(', ')})`)
                .join('; ');
            context.warnings.push(
                `[W1145] Some "common.news" translations are significantly shorter than the English text: ${shortNewsDetails}. Please check the translations.`,
            );
        }

        missingLang = [];
        Object.keys(context.ioPackageJson.common.news).forEach(version => {
            missingLang = missingLang.concat(
                common.checkLanguages(context.ioPackageJson.common.news[version], context.cfg.allowedLanguages),
            );
        });
        missingLang = missingLang.filter(lang => !context.cfg.requiredLanguages.includes(lang));
        if (missingLang.length) {
            missingLang = [...new Set(missingLang)]; // make unique
            context.warnings.push(
                `[W1054] Missing suggested translation into ${missingLang.join()} of some "common.news" in io-package.json.`,
            );
        }
    }

    // check main entry
    if (context.ioPackageJson.common.mode !== 'none' && context.ioPackageJson.common.mode !== 'extension') {
        if (!context.packageJson.main) {
            !context.ioPackageJson.common.onlyWWW && context.errors.push('[E1043] No main found in the package.json');
        } else {
            context.checks.push('"main" found in package.json');
            if (!context.packageJson.main.endsWith('.js') && !context.packageJson.main.endsWith('.ts')) {
                !context.ioPackageJson.common.onlyWWW &&
                    context.errors.push(
                        `[E1063] common.mode "${context.ioPackageJson.common.mode}" requires JavaScript or Typescript file for "main" in package.json`,
                    );
            } else {
                context.checks.push('"main" references .js or .ts file');
            }
        }
    }

    if (context.ioPackageJson.instanceObjects) {
        const instanceObjects = context.ioPackageJson.instanceObjects;
        if (!(instanceObjects instanceof Array)) {
            context.warnings.push('[W1046] instanceObjects must be an Array in io-package.json');
        } else {
            const validStateCommonKeys = new Set([
                'min',
                'max',
                'step',
                'unit',
                'def',
                'defAck',
                'desc',
                'read',
                'write',
                'role', // string
                'states',
                'workingID',
                'custom',
                'type',
                'name', // StringOrTranslated
                'expert', // boolean
                'dontDelete', // boolean
                'color', // string
                'icon', // string
            ]);

            instanceObjects.forEach((instanceObject, index) => {
                if (!instanceObject || typeof instanceObject !== 'object' || Array.isArray(instanceObject)) {
                    context.warnings.push(`[W1118] io-package.json: instanceObject[${index}] must be an object`);
                    return;
                }

                if (
                    (instanceObject._id === undefined ||
                    typeof instanceObject._id !== 'string' ||
                    !instanceObject._id.trim()) && (instanceObject.type !== 'meta')
                ) {
                    context.warnings.push(`[W1119] io-package.json: instanceObject[${index}] must define non-empty string "_id"`);
                }

                if (instanceObject.type !== undefined && !instanceObjectValidTypes.includes(instanceObject.type)) {
                    context.warnings.push(`[W1047] io-package.json: instanceObject type has an invalid type: ${instanceObject.type}`);
                }

                if (instanceObject.type !== 'state') {
                    return;
                }

                if (
                    !instanceObject.common ||
                    typeof instanceObject.common !== 'object' ||
                    Array.isArray(instanceObject.common)
                ) {
                    context.warnings.push(
                        `[W1120] io-package.json: instanceObject "${instanceObject._id || index}" with type "state" must have "common" object`,
                    );
                    return;
                }

                if (typeof instanceObject.common.type !== 'string') {
                    context.warnings.push(
                        `[W1048] io-package.json: instanceObject common.type has an invalid type! Expected "string", received  "${typeof instanceObject.common.type}"`,
                    );
                } else if (!instanceObjectStateTypes.includes(instanceObject.common.type)) {
                    context.warnings.push(
                        `[W1049] io-package.json: instanceObject common.type has an invalid value: ${instanceObject.common.type}`,
                    );
                }

                ['min', 'max', 'step'].forEach(key => {
                    if (instanceObject.common[key] !== undefined && typeof instanceObject.common[key] !== 'number') {
                        context.warnings.push(
                            `[W1121] io-package.json: instanceObject "${instanceObject._id || index}" common.${key} must be a number`,
                        );
                    }
                });

                if (instanceObject.common.unit !== undefined && typeof instanceObject.common.unit !== 'string') {
                    context.warnings.push(
                        `[W1122] io-package.json: instanceObject "${instanceObject._id || index}" common.unit must be a string`,
                    );
                }

                if (
                    instanceObject.common.desc !== undefined &&
                    typeof instanceObject.common.desc !== 'string' &&
                    (typeof instanceObject.common.desc !== 'object' ||
                        instanceObject.common.desc === null ||
                        Array.isArray(instanceObject.common.desc))
                ) {
                    context.warnings.push(
                        `[W1123] io-package.json: instanceObject "${instanceObject._id || index}" common.desc must be a string or object`,
                    );
                }

                if (typeof instanceObject.common.read !== 'boolean') {
                    context.warnings.push(
                        `[W1124] io-package.json: instanceObject "${instanceObject._id || index}" common.read is mandatory and must be boolean`,
                    );
                }
                if (typeof instanceObject.common.write !== 'boolean') {
                    context.warnings.push(
                        `[W1125] io-package.json: instanceObject "${instanceObject._id || index}" common.write is mandatory and must be boolean`,
                    );
                }
                if (typeof instanceObject.common.role !== 'string' || !instanceObject.common.role.trim()) {
                    context.warnings.push(
                        `[W1126] io-package.json: instanceObject "${instanceObject._id || index}" common.role is mandatory and must be a non-empty string`,
                    );
                }
                if (
                    instanceObject.common.states !== undefined &&
                    (typeof instanceObject.common.states !== 'object')
                ) {
                    context.warnings.push(
                        `[W1127] io-package.json: instanceObject "${instanceObject._id || index}" common.states must be an object`,
                    );
                }

                if (instanceObject.common.defAck !== undefined && typeof instanceObject.common.defAck !== 'boolean') {
                    context.warnings.push(
                        `[W1128] io-package.json: instanceObject "${instanceObject._id || index}" common.defAck must be boolean`,
                    );
                }

                if (instanceObject.common.expert !== undefined && typeof instanceObject.common.expert !== 'boolean') {
                    context.warnings.push(
                        `[W1136] io-package.json: instanceObject "${instanceObject._id || index}" common.expert must be boolean`,
                    );
                }

                if (
                    instanceObject.common.workingID !== undefined &&
                    typeof instanceObject.common.workingID !== 'string'
                ) {
                    context.warnings.push(
                        `[W1129] io-package.json: instanceObject "${instanceObject._id || index}" common.workingID must be string`,
                    );
                }
                if (
                    typeof instanceObject.common.type === 'string' &&
                    !doesValueMatchStateType(instanceObject.common.def, instanceObject.common.type)
                ) {
                    context.warnings.push(
                        `[W1130] io-package.json: instanceObject "${instanceObject._id || index}" common.def must match common.type "${instanceObject.common.type}"`,
                    );
                }

                Object.keys(instanceObject.common).forEach(commonKey => {
                    if (!validStateCommonKeys.has(commonKey)) {
                        context.warnings.push(
                            `[W1131] io-package.json: instanceObject "${instanceObject._id || index}" has unsupported common.${commonKey} attribute`,
                        );
                    }
                });

                // Deprecated roles are reported with their replacement instead of as unknown roles
                const deprecatedRoleReplacement = getDeprecatedRoleReplacement(instanceObject.common.role);
                if (deprecatedRoleReplacement) {
                    context.warnings.push(
                        `[W1146] io-package.json: instanceObject "${instanceObject._id || index}" role "${instanceObject.common.role}" is deprecated. Please use ${deprecatedRoleReplacement} instead.`,
                    );
                } else if (typeof instanceObject.common.role === 'string') {
                    // Fast path: direct key lookup (covers the vast majority of roles)
                    let roleDefinition = STATE_ROLE_RULES[instanceObject.common.role];

                    // Slow path: scan for wildcard patterns if no direct match was found
                    if (!roleDefinition) {
                        const wildcardKeys = Object.keys(STATE_ROLE_RULES).filter(k => k.includes('*'));
                        for (const pattern of wildcardKeys) {
                            // Convert the wildcard pattern to a RegExp:
                            // escape all regex-special chars except '*', then replace '*' with '.*'
                            const regexStr = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
                            if (new RegExp(`^${regexStr}$`).test(instanceObject.common.role)) {
                                roleDefinition = STATE_ROLE_RULES[pattern];
                                break;
                            }
                        }
                    }

                    if (!roleDefinition) {
                        context.warnings.push(
                            `[W1132] io-package.json: instanceObject "${instanceObject._id || index}" common.role "${instanceObject.common.role}" is not a known ioBroker state role`,
                        );
                        return;
                    }

                    if (!Object.keys(roleDefinition).length) {
                        return;
                    }

                    if (roleDefinition.types && !roleDefinition.types.includes(instanceObject.common.type)) {
                        context.warnings.push(
                            `[W1133] io-package.json: instanceObject "${instanceObject._id || index}" role "${instanceObject.common.role}" expects common.type to be one of [${roleDefinition.types.join(', ')}], but found "${instanceObject.common.type}"`,
                        );
                    }
                    if ('read' in roleDefinition && instanceObject.common.read !== roleDefinition.read) {
                        context.warnings.push(
                            `[W1134] io-package.json: instanceObject "${instanceObject._id || index}" role "${instanceObject.common.role}" expects common.read=${roleDefinition.read}`,
                        );
                    }
                    if ('write' in roleDefinition && instanceObject.common.write !== roleDefinition.write) {
                        context.warnings.push(
                            `[W1135] io-package.json: instanceObject "${instanceObject._id || index}" role "${instanceObject.common.role}" expects common.write=${roleDefinition.write}`,
                        );
                    }
                }

                if (instanceObject.common.color !== undefined && typeof instanceObject.common.color !== 'string') {
                    context.warnings.push(
                        `[W1140] io-package.json: instanceObject "${instanceObject._id || index}" common.color must be a string`,
                    );
                }

                if (instanceObject.common.icon !== undefined && typeof instanceObject.common.icon !== 'string') {
                    context.warnings.push(
                        `[W1141] io-package.json: instanceObject "${instanceObject._id || index}" common.icon must be a string`,
                    );
                }
            });
        }
    }

    if (!context.ioPackageJson.common.connectionType) {
        !context.ioPackageJson.common.onlyWWW &&
            context.errors.push('[E1050] No "common.connectionType" found in io-package.json');
    } else if (!['local', 'cloud', 'none'].includes(context.ioPackageJson.common.connectionType)) {
        context.errors.push(
            `[E1051] "common.connectionType" type has an invalid value "${context.ioPackageJson.common.connectionType}"`,
        );
    }

    if (!context.ioPackageJson.common.dataSource) {
        !context.ioPackageJson.common.onlyWWW &&
            context.errors.push('[E1052] No "common.dataSource" found in io-package.json');
    } else if (!['poll', 'push', 'assumption', 'none'].includes(context.ioPackageJson.common.dataSource)) {
        context.errors.push(
            `[E1053] "common.dataSource" type has an invalid value "${context.ioPackageJson.common.dataSource}"`,
        );
    }

    if (context.ioPackageJson.common.supportsCustoms) {
        if (!context.ioPackageJson.common.adminUI?.custom && context.ioPackageJson.common.adminUI?.custom !== 'json') {
            context.errors.push(`[E1096] "common.supportCustoms" requires "common.adminUI.custom" to be defined`);
        } else {
            context.checks.push('"support.customs" is set and "adminUI.custom" requires "json"');
        }
    } else {
        context.checks.push('"support.customs" is not set');
    }

    // check js-controller dependency
    let currentJsControllerVersion = undefined;
    if (context.ioPackageJson.common.dependencies) {
        if (!(context.ioPackageJson.common.dependencies instanceof Array)) {
            context.errors.push(`[E1085] "common.dependencies" must be an array at io-package.json`);
        } else {
            // Check for empty dependency objects
            const emptyDependencies = context.ioPackageJson.common.dependencies.filter(
                dep => typeof dep === 'object' && dep !== null && Object.keys(dep).length === 0,
            );
            if (emptyDependencies.length > 0) {
                context.errors.push(
                    `[E1100] Empty dependency objects found in "common.dependencies" at io-package.json. Please remove empty objects.`,
                );
            }

            const dependencyArray = common.getDependencyArray(context.ioPackageJson.common.dependencies);

            // Admin is not allowed in dependencies (globalDependencies only)
            if (dependencyArray.includes('admin')) {
                context.errors.push(`[E1060] "admin" is not allowed in common.dependencies`);
            }

            const jsControllerDependency = context.ioPackageJson.common.dependencies.find(dep =>
                Object.keys(dep).find(attr => attr === 'js-controller'),
            );
            if (jsControllerDependency) {
                common.debug(`Found current js-controller dependency "${jsControllerDependency['js-controller']}"`);

                if (!jsControllerDependency['js-controller'].startsWith('>=')) {
                    context.errors.push(
                        `[E1059] common.dependencies "js-controller" dependency should always allow future versions (>=x.x.x) - recommended: {"js-controller": ">=${recommendedJsControllerVersion}"}.`,
                    );
                } else {
                    currentJsControllerVersion = jsControllerDependency['js-controller'].replace(/[^\d.]/g, '');
                }
            } else {
                if (!context.ioPackageJson.common.onlyWWW) {
                    if (requiredJsControllerVersion !== recommendedJsControllerVersion) {
                        context.errors.push(
                            `[E1062] js-controller dependency missing. js-controller ${requiredJsControllerVersion} is required as minimum, ${recommendedJsControllerVersion} is recommended. Please add to dependencies at io-package.json.`,
                        );
                    } else {
                        context.errors.push(
                            `[E1062] js-controller dependency missing. js-controller ${requiredJsControllerVersion} is required as minimum. Please add to dependencies at io-package.json.`,
                        );
                    }
                }
            }
        }
    } else {
        if (!context.ioPackageJson.common.onlyWWW) {
            context.errors.push(`[E1085] "common.dependencies" must be an array at io-package.json`);
            if (requiredJsControllerVersion !== recommendedJsControllerVersion) {
                context.errors.push(
                    `[E1062] js-controller dependency missing. js-controller ${requiredJsControllerVersion} is required as minimum, ${recommendedJsControllerVersion} is recommended. Please add to dependencies at io-package.json.`,
                );
            } else {
                context.errors.push(
                    `[E1062] js-controller dependency missing. js-controller ${requiredJsControllerVersion} is required as minimum. Please add to dependencies at io-package.json.`,
                );
            }
        }
    }

    //
    // increase dependency as required by addition features
    //
    if (context.ioPackageJson && context.ioPackageJson.common && context.ioPackageJson.common.supportedMessges) {
        requiredJsControllerVersion = common.maxVersion(requiredJsControllerVersion, '5.0.18');
    }
    if (context.ioPackageJson && context.ioPackageJson.common && context.ioPackageJson.common.nodeProcessParams) {
        requiredJsControllerVersion = common.maxVersion(requiredJsControllerVersion, '5.0.18');
    }
    if (encryptedNativeHasDotIds) {
        requiredJsControllerVersion = common.maxVersion(requiredJsControllerVersion, '7.0.7');
    }

    // Store the resolved version in context for use by later check modules (e.g. M5000_Code)
    context.currentJsControllerVersion = currentJsControllerVersion;

    if (
        currentJsControllerVersion &&
        compareVersions.compare(requiredJsControllerVersion, currentJsControllerVersion, '>')
    ) {
        if (requiredJsControllerVersion !== recommendedJsControllerVersion) {
            context.errors.push(
                `[E1057] js-controller ${currentJsControllerVersion} listed as dependency but ${requiredJsControllerVersion} is required as minimum, ${recommendedJsControllerVersion} is recommended. Please update dependency at io-package.json.`,
            );
        } else {
            context.errors.push(
                `[E1057] js-controller ${currentJsControllerVersion} listed as dependency but ${requiredJsControllerVersion} is required as minimum. Please update dependency at io-package.json.`,
            );
        }
    } else if (
        currentJsControllerVersion &&
        compareVersions.compare(recommendedJsControllerVersion, currentJsControllerVersion, '>')
    ) {
        context.warnings.push(
            `[W1056] js-controller ${currentJsControllerVersion} listed as dependency but ${recommendedJsControllerVersion} is recommended. Please consider updating dependency at io-package.json.`,
        );
    }

    // check admin dependency
    let requireAdmin =
        // some config is present and does not state 'none'
        context.ioPackageJson.common.materialize ||
        context.ioPackageJson.common.materializeTab ||
        (context.ioPackageJson.common.adminUI?.config && context.ioPackageJson.common.adminUI?.config !== 'none') ||
        (context.ioPackageJson.common.adminUI?.custom && context.ioPackageJson.common.adminUI?.custom !== 'none') ||
        (context.ioPackageJson.common.adminUI?.tab && context.ioPackageJson.common.adminUI?.tab !== 'none') ||
        // or its pure old html without any setting
        (!context.ioPackageJson.common.materialize &&
            !context.ioPackageJson.common.materializeTab &&
            !context.ioPackageJson.common.adminUI?.config &&
            !context.ioPackageJson.common.adminUI?.custom &&
            !context.ioPackageJson.common.adminUI?.tab);

    // admin itself does never require admin
    if (context.adapterName === 'admin') {
        requireAdmin = false;
    }

    common.debug(`admin dependency is ${requireAdmin ? '' : 'not'}required`);

    // no longer needed as minimum admin is 7.x.x now
    // if (context.cfg.hasJsonConfig) {
    //     requiredAdminVersion = common.maxVersion(requiredAdminVersion, '6.17.14');
    // }

    let currentAdminVersion = undefined;
    if (context.ioPackageJson.common.globalDependencies) {
        if (!(context.ioPackageJson.common.globalDependencies instanceof Array)) {
            context.errors.push(`[E1086] "common.globalDependencies" must be an array at io-package.json`);
        } else {
            // Check for empty dependency objects
            const emptyGlobalDependencies = context.ioPackageJson.common.globalDependencies.filter(
                dep => typeof dep === 'object' && dep !== null && Object.keys(dep).length === 0,
            );
            if (emptyGlobalDependencies.length > 0) {
                context.errors.push(
                    `[E1101] Empty dependency objects found in "common.globalDependencies" at io-package.json. Please remove empty objects.`,
                );
            }

            const dependencyArray = common.getDependencyArray(context.ioPackageJson.common.globalDependencies);

            // js-controller is not allowed in global dependencies (dependencies only)
            if (dependencyArray.includes('js-controller')) {
                context.errors.push(`[E1061] "js-controller" is not allowed in common.globalDependencies`);
            }

            const adminDependency = context.ioPackageJson.common.globalDependencies.find(dep =>
                Object.keys(dep).find(attr => attr === 'admin'),
            );
            if (adminDependency) {
                common.debug(`Found current admin dependency "${adminDependency['js-controller']}"`);

                if (!adminDependency['admin'].startsWith('>=')) {
                    context.errors.push(
                        `[E1089] common.globalDependencies "admin" dependency should always allow future versions (>=x.x.x) - recommended: {"admin": ">=${recommendedAdminVersion}"}.`,
                    );
                } else {
                    currentAdminVersion = adminDependency['admin'].replace(/[^\d.]/g, '');
                }
                if (!requireAdmin) {
                    context.warnings.push(
                        `[S1091] admin dependency (${adminDependency['admin']}) at io-package.json is not required as 'common.adminUI' specifies that no UI exists. Feel free to remove.`,
                    );
                }
            } else {
                if (requireAdmin) {
                    if (requiredAdminVersion !== recommendedAdminVersion) {
                        context.errors.push(
                            `[E1090] admin dependency missing. admin ${requiredAdminVersion} is required as minimum, ${recommendedAdminVersion} is recommended. Please add to globalDependencies at io-package.json.`,
                        );
                    } else {
                        context.errors.push(
                            `[E1090] admin dependency missing. admin ${requiredAdminVersion} is required as minimum. Please add to globalDependencies at io-package.json.`,
                        );
                    }
                }
            }
        }
    } else {
        if (requireAdmin) {
            // context.errors.push(`[E1086] "common.globalDependencies" must be an array at io-package.json`);
            if (requiredAdminVersion !== recommendedAdminVersion) {
                context.errors.push(
                    `[E1090] admin dependency missing. admin ${requiredAdminVersion} is required as minimum, ${recommendedAdminVersion} is recommended. Please add to globalDependencies at io-package.json.`,
                );
            } else {
                context.errors.push(
                    `[E1090] admin dependency missing. admin ${requiredAdminVersion} is required as minimum. Please add to globalDependencies at io-package.json.`,
                );
            }
        }
    }

    if (currentAdminVersion && compareVersions.compare(requiredAdminVersion, currentAdminVersion, '>')) {
        if (requiredAdminVersion !== recommendedAdminVersion) {
            context.errors.push(
                `[E1057] admin ${currentAdminVersion} listed as dependency but ${requiredAdminVersion} is required as minimum, ${recommendedAdminVersion} is recommended. Please update globalDependency at io-package.json.`,
            );
        } else {
            context.errors.push(
                `[E1057] admin ${currentAdminVersion} listed as dependency but ${requiredAdminVersion} is required as minimum. Please update globalDependency at io-package.json.`,
            );
        }
    } else if (currentAdminVersion && compareVersions.compare(recommendedAdminVersion, currentAdminVersion, '>')) {
        context.warnings.push(
            `[W1056] admin ${currentAdminVersion} listed as dependency but ${recommendedAdminVersion} is recommended. Please consider updating globalDependency at io-package.json.`,
        );
    } else {
        if (requireAdmin) {
            context.checks.push('"admin" dependendy satisfied');
        } else {
            context.checks.push('"admin" dependendy not required');
        }
    }

    if (!context.ioPackageJson.common.onlyWWW) {
        if (!context.ioPackageJson.common.tier) {
            context.errors.push(
                `[E1035] "common.tier" is required in io-package.json. Please check https://github.com/ioBroker/ioBroker.docs/blob/master/docs/en/dev/objectsschema.md#adapter.`,
            );
        } else if (![1, 2, 3].includes(context.ioPackageJson.common.tier)) {
            context.errors.push(
                `[E1055] Invalid "common.tier" value: ${context.ioPackageJson.common.tier} at io-package.json. Only 1, 2 or 3 are allowed!`,
            );
        } else {
            context.checks.push('"common.tier" is valid in io-package.json');
        }
    } else {
        context.checks.push('"common.tier" check skipped for wwwOnly adapter.');
    }

    if (context.ioPackageJson.common.automaticUpgrade) {
        context.errors.push(
            `[E1037] "common.automaticUpgrade" will be defined by the user. Please remove from io-package.json`,
        );
    } else {
        context.checks.push('"common.automaticUpgrade" does not exist in io-package.json');
    }

    if (context.ioPackageJson.common.restartAdapters) {
        const restartAdaptersArray = context.ioPackageJson.common.restartAdapters;

        // own adapter is not allowed in a restart array
        if (restartAdaptersArray.includes(context.ioPackageJson.common.name)) {
            context.errors.push(
                `[E1076] Own adapter is not allowed to be listed at "common.restartAdapters" in io-package.json`,
            );
        } else {
            context.checks.push('Own adapter not listed at "common.restartAdapters".');
        }

        // suggest to restart 'vis-2' if 'vis' is in restart list
        if (restartAdaptersArray.includes('vis') && !restartAdaptersArray.includes('vis-2')) {
            context.warnings.push(
                `[S1102] Consider adding 'vis-2' to "common.restartAdapters" as 'vis' is already listed in io-package.json`,
            );
        }
    } else {
        context.checks.push('"restartAdapters" check skipped as object not present.');
    }

    if (context.ioPackageJson.common.nondeletable === true) {
        if (adaptersAllowedToUseNondeletable.includes(context.adapterName)) {
            context.checks.push(
                '"common.nondeletable=true" found in io-package.json for adapter allowed to use this flag',
            );
        } else {
            context.errors.push(
                '[E1084] "common.nondeletable=true" detected in io-package.json. This flag is reserved and must be removed.',
            );
        }
    } else {
        context.checks.push('"common.nondeletable" is not set to true in io-package.json');
    }

    for (const blacklist in blacklistIOPackageJson) {
        //console.log(`checking blacklist ${blacklist}`);
        let tmp = context.ioPackageJson;
        let log = '';
        for (const element of blacklist.split('.')) {
            log = `${log}.${element}`;
            // console.log(`   check ${log}`);
            tmp = tmp[element];
            if (!tmp) {
                // console.log(`   ${log} does not exist`);
                break;
            }
        }
        if (tmp) {
            if (blacklistIOPackageJson[blacklist].condition) {
                for (const condition in blacklistIOPackageJson[blacklist].condition) {
                    // console.log(
                    //     `   check condition "${condition}": ${blacklistIOPackageJson[blacklist].condition[condition]}`,
                    // );
                    if (condition === 'onlyWWW') {
                        if (context.cfg.onlyWWW !== blacklistIOPackageJson[blacklist].condition[condition]) {
                            // console.log(`    check failed`);
                            // console.log(`    ${context.ioPackageJson.common.onlyWWW}`);
                            // console.log(`    ${onlyWWW}`);
                            // console.log(`    ${blacklistIOPackageJson[blacklist].condition[condition]}`);
                            tmp = undefined;
                        }
                    }
                }
            }
        }
        if (tmp) {
            if (blacklistIOPackageJson[blacklist].err) {
                context.errors.push(`[E1084] ${blacklistIOPackageJson[blacklist].msg}`);
            } else if (blacklistIOPackageJson[blacklist].suggestion) {
                context.warnings.push(`[S1084] ${blacklistIOPackageJson[blacklist].msg}`);
            } else {
                context.warnings.push(`[W1084] ${blacklistIOPackageJson[blacklist].msg}`);
            }
        }
    }
    context.checks.push('blacklist for io-package.json checked.');

    if (context.ioPackageJson.common.extIcon) {
        let icon = null;
        try {
            if (common.isLocal()) {
                const url = context.ioPackageJson.common.extIcon.replace(context.githubUrl, '');
                icon = await common.getFile(context, url, true);
            } else {
                icon = await common.downloadURL(context, context.ioPackageJson.common.extIcon, true);
            }
            context.checks.push('"extIcon" could be downloaded');
            //console.log(icon);
        } catch (e) {
            common.debug(e);
            context.errors.push(`[E1025] External icon not found under URL: ${context.ioPackageJson.common.extIcon}`);
            icon = null;
        }
        if (icon) {
            try {
                // @ts-expect-error sizeOf does not have typing
                const image = sizeOf(icon);
                common.debug(
                    `logo ${context.ioPackageJson.common.icon} width: ${image.width}, height: ${image.height}`,
                );
                if (image.width !== image.height) {
                    context.errors.push(
                        '[E1040] width and height of logo (specified at "common.extIcon") are not equal',
                    );
                } else {
                    context.checks.push('width and height of "extIcon" logo are equal');
                    if (image.width < 32) {
                        context.errors.push(
                            '[E1041] logo (specified at "common.extIcon") is too small. It must be greater or equal than 32x32',
                        );
                    } else if (image.width > 512) {
                        context.errors.push(
                            '[E1042] logo (specified at "common.extIcon") is too big. It must be less or equal than 512x512',
                        );
                    } else {
                        context.checks.push('"extIcon" logo is of correct size');
                    }
                }
            } catch (e) {
                common.debug(e);
                context.errors.push(`[E1097] External icon ${context.ioPackageJson.common.extIcon} cannot be parsed`);
            }
        }
    }

    if (!context.ioPackageJson.common.onlyWWW && context.packageJson.main) {
        try {
            await common.getFile(context, `/${context.packageJson.main}`);
            context.checks.push(`${context.packageJson.main} could be downloaded`);
        } catch (e) {
            common.debug(e);
            if (!context.ioPackageJson.common.nogit) {
                context.errors.push(
                    `[E1024] Main file not found under URL: ${context.githubUrl}/${context.packageJson.main}.`,
                );
            } else if (!context.packageJson.main.startsWith('build/')) {
                context.warnings.push(
                    `[W1038] Main file not found under URL: ${context.githubUrl}/${context.packageJson.main} and not located at build/ directory too.`,
                );
            }
        }
    }

    if (context.ioPackageJson.common.plugins && typeof context.ioPackageJson.common.plugins === 'object') {
        const pluginNames = Object.keys(context.ioPackageJson.common.plugins);
        const allDeps = {
            ...(context.packageJson.dependencies || {}),
        };
        const missingPluginDeps = pluginNames
            .filter(name => name !== 'sentry')
            .filter(name => !allDeps[`@iobroker/plugin-${name}`]);
        if (missingPluginDeps.length > 0) {
            for (const pluginName of missingPluginDeps) {
                context.warnings.push(
                    `[W1115] Plugin "${pluginName}" listed in io-package.json but "@iobroker/plugin-${pluginName}" is not listed as dependency in package.json.`,
                );
            }
        } else {
            context.checks.push(
                'All plugins in "common.plugins" have corresponding entries in package.json dependencies.',
            );
        }

        // W1116: if sentry plugin is used, no explicit @sentry/* packages should be in dependencies
        if (pluginNames.includes('sentry')) {
            const sentryDeps = Object.keys(context.packageJson.dependencies || {}).filter(dep =>
                dep.startsWith('@sentry/'),
            );
            if (sentryDeps.length > 0) {
                context.warnings.push(
                    `[W1116] Sentry plugin is configured in io-package.json but "@sentry/*" packages (${sentryDeps.join(', ')}) are listed as dependencies in package.json. When using the sentry plugin, explicit @sentry/* dependencies should not be added.`,
                );
            } else {
                context.checks.push('Sentry plugin used and no explicit @sentry/* dependencies found in package.json.');
            }
        }
    } else {
        context.checks.push('"common.plugins" not found in io-package.json, skipping check');
    }

    if (context.ioPackageJson.notifications) {
        if (!Array.isArray(context.ioPackageJson.notifications)) {
            context.errors.push('[E1112] "notifications" in io-package.json must be an array');
        } else {
            if (checkNotificationsTranslations(context.ioPackageJson.notifications, context.cfg.allowedLanguages)) {
                context.errors.push(
                    `[E1139] "notifications" in io-package.json must be translated into all supported languages (${context.cfg.allowedLanguages.join(', ')})`,
                );
            } else {
                context.checks.push('"notifications" in io-package.json are translated into all supported languages');
            }

            const { missingScopeNotifications, unsupportedScopeNotifications } = checkNotificationScopes(
                context.ioPackageJson.notifications,
                context.adapterName,
                generallyAllowedNotificationScopes,
            );

            for (const notificationIndex of missingScopeNotifications) {
                context.errors.push(
                    `[E1137] "notifications[${notificationIndex}].scope" is missing in io-package.json`,
                );
            }

            for (const notification of unsupportedScopeNotifications) {
                context.warnings.push(
                    `[W1142] "notifications[${notification.index}].scope" has unsupported value "${notification.scope}" in io-package.json. Use "${context.adapterName.toLowerCase()}" or a generally allowed scope.`,
                );
            }
        }
    } else {
        context.checks.push('"notifications" not found in io-package.json, skipping check');
    }

    // single free
    // first free 187

    return context;
}

exports.getIOPackageJson = getIOPackageJson;
exports.checkIOPackageJson = checkIOPackageJson;

// List of error and warnings used at this module
// ----------------------------------------------

// [1000] Cannot parse ioPackage.json: ${e}
// [1001] io-package.json must have at least empty "native" attribute
// [1002] io-package.json must have common object
// [1003] "common.name" in io-package.json must be equal to "${context.adapterName.toLowerCase()}'". Now is ${context.ioPackageJson.common.name}
// [1004] No "common.titleLang" found in io-package.json
// [1005] "common.titleLang" must be an object. Now: ${JSON.stringify(context.ioPackageJson.common.titleLang)}
// [1006] "common.titleLang" must not have ioBroker in the name. It is clear, for what this adapter was created. Now: ${JSON.stringify(context.ioPackageJson.common.titleLang)}
// [1007] No "common.version" found in io-package.json
// [1008] No "common.desc" found in io-package.json
// [1009] "common.desc" in io-package.json must be an object for many languages. Found only "${context.ioPackageJson.common.desc}"
// [1010] Icon not found in the io-package.json
// [1011] extIcon not found in the io-package.json
// [1012] extIcon must be the same as an icon but with github path
// [1013] Adapter should support compact mode
// [1014] "common.noConfig=true" requires "common.adminUI.config" to be set to "none"'
// [1015] "common.licenseInformation" not found in io-package.json
// [1016] No SPDX license found at "common.licenseInformation". Please use one of listed here: https://spdx.org/licenses/
// [1017] Licenses in package.json and in io-package.json are different
// [1018] Versions in package.json and in io-package.json are different
// [1019] No type found in io-package.json
// [1020] Unknown type found in io-package.json
// [1021] No authors found in io-package.json
// [1022] authors must be an Array in io-package.json
// [1023] Authors may not be empty in io-package.json
// [1024] Main file not found under URL: ${context.githubUrl}/${context.packageJson.main}
// [1025] External icon not found under URL: ${context.ioPackageJson.common.extIcon}
// [1026] Missing mandatory translation into ${missingLang.join()} of "common.titleLang" in io-package.json.
// [1027] Missing suggested translation into ${missingLang.join()} of "common.titleLang" in io-package.json.
// [1028] "common.titleLang" should not contain word "adapter" in the name. It is clear, that this is adapter. Now: ${JSON.stringify(context.ioPackageJson.common.titleLang)}
// [1029] Admin support not specified. Please add "common.adminUI.config = json|materialize|html|none"
// [1030] No "common.news" found in io-package.json
// [1031] Too many "common.news" found in io-package.json. Must be less than 20. Please remove old news.
// [1032] Many "common.news" found in io-package.json. Repository builder will truncate at 7 news. Please remove old news.
// [1033] Missing mandatory translation into ${missingLang.join()} of "common.desc" in io-package.json.
// [1034] Missing suggested translation into ${missingLang.join()} of "common.desc" in io-package.json.
// [1035] "common.tier" is required in io-package.json. Please check https://github.com/ioBroker/ioBroker.docs/blob/master/docs/en/dev/objectsschema.md#adapter.
// [1036] No "common.news" found for actual version ${context.ioPackageJson.common.version} in io-package.json
// [1037] "common.automaticUpgrade" will be defined by the user. Please remove from io-package.json
// [1038] Main file not found under URL: ${context.githubUrl}/${context.packageJson.main} and not located at build/ directory too.
// [1039] Please evaluate whether adapter can be modified to support compact mode.
// [1040] width and height of logo are not equal
// [1041] logo is too small. It must be greater or equal than 32x32
// [1042] logo is too big. It must be less or equal than 512x512
// [1043] No main found in the package.json
// [1044] common.installedFrom field found in io-package.json. Must be removed.
// [1045] Missing mandatory translation into ${missingLang.join()} of some "common.news" in io-package.json.
// [1046] instanceObjects must be an Array in io-package.json
// [1047] instanceObject type has an invalid type: ${instanceObject.type}
// [1048] instanceObject common.type has an invalid type! Expected "string", received  "${typeof instanceObject.common.type}"
// [1049] instanceObject common.type has an invalid value: ${instanceObject.common.type}
// [1050] No "common.connectionType" found in io-package.json
// [1051] "common.connectionType" type has an invalid value "${context.ioPackageJson.common.connectionType}"
// [1052] No "common.dataSource" found in io-package.json
// [1053] "common.dataSource" type has an invalid value "${context.ioPackageJson.common.dataSource}"
// [1054] Missing suggested translation into ${missingLang.join()} of some "common.news" in io-package.json.
// [1055] Invalid "common.tier" value: ${context.ioPackageJson.common.tier} at io-package.json. Only 1, 2 or 3 are allowed!
// [1056] js-controller ${currentJsControllerVersion} listed as dependency but ${recommendedJsControllerVersion} is recommended. Please consider updating dependency at io-package.json.
// [1057] js-controller ${currentJsControllerVersion} listed as dependency but ${requiredJsControllerVersion} is required as minimum, ${recommendedJsControllerVersion} is recommended. Please update dependency at io-package.json.
// [1058] "common.title" is deprecated in io-package.json. Please remove from io-package.json.
// [1059] common.dependencies "js-controller" dependency should always allow future versions (>=x.x.x) - recommended: {"js-controller": ">=${recommendedJsControllerVersion}"}
// [1060] "admin" is not allowed in common.dependencies
// [1061] "js-controller" is not allowed in common.globalDependencies
// [1062] js-controller dependency missing. js-controller ${requiredJsControllerVersion} is required as minimum, ${recommendedJsControllerVersion} is recommended. Please add to dependencies at io-package.json.
// [1063] common.mode "${context.ioPackageJson.common.mode}" requires JavaScript file for "main" in package.json
// [1064] onlyWWW should have common.mode "none" in io-package.json
// [1065] "common.mode" not found in io-package.json
// [1066] "common.mode: ${context.ioPackageJson.common.mode}" is unknown in io-package.json.
// [1067] scheduled adapters must have "common.schedule" property in io-package.json
// [1068] "common.keywords" must not contain "${forbiddenKeywords.join(', ')}" io-package.json0
// [1069] "common.keywords" must be an array within io-package.json and contain some useful keywords
// [1070] "common.licenseInformation.type" is invalid. Select valid type (e.g. free)
// [1071] "common.licenseInformation.link" is required for non-free adapters
// [1072] "common.localLink" in io-package.json is deprecated. Please define object "common.localLinks": { "_default": "..." }
// [1073] Potential sensitive data "${missingProtected.join()}" not listed at "protectedNative" in io-package.json
// [1073] Potential sensitive data "${suspiciousKeys.join()}" not listed at "protectedNative" in io-package.json
// [1074] Potential sensitive data "${missingProtected.join()}" not listed at "encryptedNative" in io-package.json
// [1074] Potential sensitive data "${suspiciousKeys.join()}" not listed at "encryptedNative" in io-package.json
// [1075] Release "${version}" at "common.news" in io-package.json is malformed.
// [1076] Own adapter is not allowed to be listed at "common.restartAdapters" in io-package.json
// [1077] "common.main" is deprecated in io-package.json. For js-controller >= 3.3 please use package.json main and remove "common.main" from io-package.json.
// [1078] "common.materialize" is deprecated in io-package.json. For admin version >= 5 please use the property "common.adminUI"
// [1079] "common.materializeTab" is deprecated in io-package.json. For admin version >= 5 please use the property "common.adminUI".
// [1080] "common.noConfig" is deprecated in io-package.json.  For admin version >= 5 please use "common.adminUI.config":"none".
// [1081] "common.license" in io-package.json is deprecated. Please define object "common.licenseInformation"
// [1082] Please remove "common.license" from io-package.json as "common.licenseInformation" is declared.
// [1083] "common.licenseInformation.license" is missing
// [1084] ${blacklistIOPackageJson[blacklist].msg}
// [1084] ${blacklistIOPackageJson[blacklist].msg}
// [1085] "common.dependencies" must be an array at io-package.json
// [1086] "common.globalDependencies" must be an array at io-package.json
// [1087] "common.materialize" replaced by property "common.adminUI.config" at io-package.json. Please remove.
// [1088] "common.materializeTab" replaced by property "common.adminUI.tab" at io-package.json. Please remove.
// [1089] common.dependencies "admin" dependency should always allow future versions (>=x.x.x) - recommended: {"admin": ">=${recommendedAdminVersion}".
// [1090] admin dependency missing. admin ${requiredAdminVersion} is required as minimum, ${recommendedAdminVersion} is recommended. Please add to dependencies at io-package.json.
// [1091] admin dependency (${adminDependency['admin']}) at io-package.json is not required. Feel free to remove.
// [1092] extension adapters must list web adapter as dependency in io-package.json
// [1093] Encrypted native "${encrypted}" not listed at "protectedNative" in io-package.json
// [1094] Protected native "${protected}" not listed at "encryptedNative" in io-package.json
// [1095] Protected or encrypted element "${protected}" not listed as "native" in io-package.json
// [1096] "common.supportCustoms" requires "common.adminUI.custom" to be defined
// [1097] External icon ${context.ioPackageJson.common.extIcon} cannot be parsed
// [1098] "common.encryptedNative" must be an array at io-package.json
// [1099] "common.protectedNative" must be an array at io-package.json
// [1100] Empty dependency objects found in "common.dependencies" at io-package.json. Please remove empty objects.
// [1101] Empty dependency objects found in "common.globalDependencies" at io-package.json. Please remove empty objects.
// [1102] Consider adding 'vis-2' to "common.restartAdapters" as 'vis' is already listed in io-package.json
// [1103] Encryption of array elements "${key}" is not yet available (protectedNative-only dot keys)
// [1103] encryptedNative dot keys are supported since js-controller 7.0.7 and trigger E1057 if the version requirement is not met
// [1104] allowInit is only used with scheduled adapters and should be removed
// [1105] Schema validation: ${errorMsg}
// [1107] Could not download io-package.json schema for validation
// [1108] Schema validation failed: ${error.message}
// [1109] "common.jsonConfig" is deprecated and has been replaced by "common.adminUI" at io-package.json. Please remove.
// [1110] "common.jsonConfig" is deprecated and must be replaced by "common.adminUI" configuration at io-package.json.
// [1111] -- moved to M5000_Code.js as [E5040] (check deferred to allow scanning admin UI files)
// [1112] "notifications" in io-package.json must be an array
// [1113] "native" config object will not be used when "common.adminUI.config" is set to "none". Please remove native properties from io-package.json.
// [1114] "common.schedule" is not supported / unused for daemon adapters and should be removed from io-package.json.
// [1115] Plugin "${pluginName}" is listed in "common.plugins" of io-package.json but "@iobroker/plugin-${pluginName}" is not listed as a dependency in package.json. Please add it.
// [1116] Sentry plugin is configured in io-package.json but "@sentry/*" packages (${sentryDeps.join(', ')}) are listed as dependencies in package.json. When using the sentry plugin, explicit @sentry/* dependencies should not be added.
// [W1118] io-package.json: instanceObject[${index}] must be an object
// [W1119] io-package.json: instanceObject[${index}] must define non-empty string "_id"
// [W1120] io-package.json: instanceObject "${instanceObject._id || index}" with type "state" must have "common" object
// [W1121] io-package.json: instanceObject "${instanceObject._id || index}" common.${key} must be a number
// [W1122] io-package.json: instanceObject "${instanceObject._id || index}" common.unit must be a string
// [W1123] io-package.json: instanceObject "${instanceObject._id || index}" common.desc must be a string or object
// [W1124] io-package.json: instanceObject "${instanceObject._id || index}" common.read is mandatory and must be boolean
// [W1125] io-package.json: instanceObject "${instanceObject._id || index}" common.write is mandatory and must be boolean
// [W1126] io-package.json: instanceObject "${instanceObject._id || index}" common.role is mandatory and must be a non-empty string
// [W1127] io-package.json: instanceObject "${instanceObject._id || index}" common.states must be number or string
// [W1128] io-package.json: instanceObject "${instanceObject._id || index}" common.defAck must be boolean
// [W1129] io-package.json: instanceObject "${instanceObject._id || index}" common.workingID must be string
// [W1130] io-package.json: instanceObject "${instanceObject._id || index}" common.def must match common.type "${instanceObject.common.type}"
// [W1131] io-package.json: instanceObject "${instanceObject._id || index}" has unsupported common.${commonKey} attribute
// [W1132] io-package.json: instanceObject "${instanceObject._id || index}" common.role "${instanceObject.common.role}" is not a known ioBroker state role
// [W1133] io-package.json: instanceObject "${instanceObject._id || index}" role "${instanceObject.common.role}" expects common.type to be one of [${roleDefinition.types.join(', ')}], but found "${instanceObject.common.type}"
// [W1134] io-package.json: instanceObject "${instanceObject._id || index}" role "${instanceObject.common.role}" expects common.read=${roleDefinition.read}
// [W1135] io-package.json: instanceObject "${instanceObject._id || index}" role "${instanceObject.common.role}" expects common.write=${roleDefinition.write}
// [W1136] io-package.json: instanceObject "${instanceObject._id || index}" common.expert must be boolean
// [W1137] "common.licenseInformation.link" should not point to this repository's README.md or LICENSE file
// [W1138] "common.licenseInformation.link" should point to a readable URL
// [E1137] "notifications[${notificationIndex}].scope" is missing in io-package.json
// [E1139] "notifications" in io-package.json must be translated into all supported languages
// [W1140] io-package.json: instanceObject common.color must be a string
// [W1141] io-package.json: instanceObject common.icon must be a string
// [W1142] "notifications[${notification.index}].scope" has unsupported value "${notification.scope}" in io-package.json.
// [E1143] package.json "main" points to a TypeScript file. Please set "common.compact": false in io-package.json.
// [E1144] Untranslated "common.news" entries detected (identical to English text): ${language(version1, version2)}; ...  (error if newest release affected, else W1144)
// [W1145] Some "common.news" translations are significantly shorter than the English text: ${language(version1, version2)}; ... Please check the translations.
// [W1146] io-package.json: instanceObject "${instanceObject._id || index}" role "${instanceObject.common.role}" is deprecated. Please use ${replacement} instead.
