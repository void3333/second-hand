/** "Bureaucratic" build data, like a real pre-release game. */
export const PRODUCT_ID = 'SH-PC-1999-0001'
export const VERSION = __APP_VERSION__
export const BUILD = `${__BUILD_NUMBER__}.${__BUILD_HASH__}`
export const BUILD_DATE = __BUILD_DATE__.split('-').reverse().join('/')
export const CHANNEL = __BUILD_CHANNEL__ === 'pages' ? 'PÚBLICO' : 'DESENVOLVIMENTO'
