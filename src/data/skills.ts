export const version = 1
const categories = {
  mobile:
    'Flutter|Dart|BLoC:flutter_bloc>State Management|Cubit>State Management|Riverpod>State Management|Provider>State Management|GetIt:get_it>Dependency Injection|Kotlin|Swift|iOS|Android|React Native|Firebase|Crashlytics|Jetpack Compose|SwiftUI|Objective-C|Xcode|Gradle|Room|Coroutines|UIKit|RxSwift|State Management:управление состоянием:управления состоянием|Dependency Injection:внедрение зависимостей',
  frontend:
    'React:React.js:ReactJS|TypeScript:TS|JavaScript:JS|Next.js:NextJS|Vue.js:Vue|Angular|Svelte|Redux|MobX|HTML:HTML5|CSS:CSS3|Tailwind CSS:Tailwind|Webpack|Vite|Sass|Figma|Nuxt.js|jQuery',
  backend:
    'Node.js:NodeJS|C|C++|C#|.NET:dotnet|Go:Golang|R|Java|SQL|NoSQL|PostgreSQL:Postgres|MySQL|MongoDB|Redis|REST API:RESTful API:REST APIs|GraphQL|WebSocket:WebSockets|Python|Ruby|Rust|Scala|PHP|Spring Boot|Django|Flask|FastAPI|Express.js|NestJS|Kafka|RabbitMQ|gRPC|SQLite|Elasticsearch|Linux|Laravel|Microservices:микросервисы',
  testing:
    'Unit Testing:unit tests:модульные тесты|Integration Testing:integration tests:интеграционные тесты|Jest|Vitest|Cypress|Playwright|Selenium|JUnit|Mockito|Pytest|Appium|TDD',
  cloud:
    'AWS:Amazon Web Services|GCP:Google Cloud|Azure|Docker|Kubernetes:k8s|Terraform|Ansible|Prometheus|Grafana|Helm|Lambda|Nginx',
  delivery:
    'GitHub Actions>CI/CD|CI/CD:CICD|GitLab CI>CI/CD|Jenkins>CI/CD|Git|Fastlane|CircleCI>CI/CD|Bitrise',
}
export const skills = Object.entries(categories).flatMap(([category, list]) =>
  list.split('|').map((entry) => {
    const [names, link] = entry.split('>'),
      aliases = names.split(':'),
      key = aliases[0]
    return { category, key, label: key, aliases, links: link ? [link] : [] }
  }),
)
export function validate(entries = skills) {
  const aliases = new Set<string>(),
    keys = new Set(entries.map((item) => item.key))
  for (const item of entries) {
    if (keys.size !== entries.length || item.links.some((link) => !keys.has(link)))
      throw Error('Ошибка ключей словаря')
    for (const alias of item.aliases) {
      const normalized = alias.toLowerCase()
      if (aliases.has(normalized)) throw Error('Повтор алиаса')
      aliases.add(normalized)
    }
  }
}
validate()
