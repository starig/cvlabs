export const duties = [
  [
    'Публикация приложений',
    /publish|releas|ship|deploy|публик|выпуск|релиз/i,
    /app store|google play|stores?|стор|магазин/i,
    [],
  ],
  [
    'Автоматизация тестов',
    /writ|wrote|develop|implement|creat|automat|напис|писать|разраб|автоматиз/i,
    /automated tests?|unit tests?|integration tests?|автоматиз.*тест|автотест|модульн.*тест|интеграционн.*тест/i,
    ['Unit Testing', 'Integration Testing'],
  ],
  [
    'Оптимизация производительности',
    /improv|optimi|reduc|улучш|ускор|оптимиз|сниз/i,
    /performance|latency|load time|производительн|задерж|врем.*загруз/i,
    [],
  ],
  ['Интеграция API', /integrat|connect|интегр|подключ/i, /api|graphql/i, ['REST API', 'GraphQL']],
  [
    'Наставничество',
    /mentor|coach|наставни|ментор|обуча/i,
    /engineer|developer|junior|team|разработ|команд|младш/i,
    [],
  ],
] as const
export const required =
  /requirements|must have|mandatory|required|требования|обязательно|мы ожидаем|что нужно|необходимо/i
export const preferred =
  /nice.to.have|preferred|optional|a plus|желательно|плюсом|преимуществ|приветствуется/i
export const standard =
  /responsibilities|duties|what you.ll do|обязанности|задачи|чем предстоит заниматься/i
export const ignore =
  /^(about (us|the company)|benefits|we offer|perks|о компании|мы предлагаем|бонусы|условия работы)/i
export const negative = /\b(no|without|never|not|lack of)\b|(?:^|\s)(нет|без|не)\s/i
export const constraint =
  /years?|\byrs\b|лет|год[а]?|english|английск|[abc][12]\b|visa|виз[аы]|location|локаци|remote|relocat|офис|residen|degree|часов.*пояс/i
