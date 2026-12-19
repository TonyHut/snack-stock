# Как это выглядело бы на Java

Приложение написано на **JavaScript**: только он работает прямо в браузере телефона.
**Java** — другой язык, хоть название и похоже. Обычно на нём пишут сервер (бэкенд) или Android-приложения.
Здесь коротко: какие идеи из каждой итерации есть в Java и как они там называются.

| JavaScript (у нас) | Java |
|---|---|
| файл-модуль `inventory.js` | класс `Inventory` в пакете `com.snackstock.inventory` |
| `export` / `import` | `public` + `import com.snackstock...` |
| объект `{ name, qty }` | класс `Item { String name; int qty; }` или `record Item(String name, int qty)` |
| `npm`, `package.json` | Maven `pom.xml` / Gradle `build.gradle` |
| сборка esbuild → `dist/` | `mvn package` → `.jar` |

---

## Итерация 1 — модули и слои
Наши папки `core / providers / modules / ui` — это **пакеты** в Java:
```java
package com.snackstock.inventory;

public class Inventory {
    private static final int LOW_STOCK = 10;            // как LOW_STOCK в config.js
    public boolean isLow(Item it) { return it.qty() <= LOW_STOCK; }
}
```
То, что у нас «провайдер с одинаковыми методами», в Java записывается явно через **интерфейс**:
```java
public interface StorageProvider {               // как local.js / claude-cloud.js
    Data load();
    void save(Data data);
}
public class LocalStorageProvider implements StorageProvider { ... }
```
В JS интерфейс — просто договорённость (одинаковые имена функций). Java проверяет его при компиляции.

## Итерация 2 — хостинг и feature detection
- Сайт на GitHub Pages — это статические файлы. Java-сервер так не выложить, ему нужен хостинг, где он постоянно
  запущен (Render, Railway, VPS). Отсюда «засыпание» бесплатных серверов, о котором ты слышал.
- GitHub Actions одинаково собирает и Java (`mvn package`), и JS (`npm run build`).
- `?.` (optional chaining) в Java нет. Аналог — `Optional`:
  `Optional.ofNullable(storage).map(Storage::persist).orElse(false)`.

## Итерация 3 — база данных, вход, async
- У нас браузер ходит в Firebase напрямую, а права проверяют правила базы. В классической Java-схеме между
  телефоном и базой стоит **свой сервер**: Spring Boot + PostgreSQL. Права проверяет Spring Security:
  ```java
  @PreAuthorize("hasRole('EDITOR')")
  @PostMapping("/workspaces/{ws}/items")
  public Item save(@PathVariable String ws, @RequestBody Item item) { return repo.save(item); }
  ```
- Наш «адаптер» (Firestore → интерфейс cloud-sync) — классический паттерн из Java (Adapter, книга «Gang of Four»):
  класс реализует нужный интерфейс и внутри вызывает чужой API.
- `async/await` и `Promise` в Java выглядят как `CompletableFuture`:
  ```java
  CompletableFuture<Workspace> ws = db.get("workspaces/" + uid)
      .thenCompose(snap -> snap.exists() ? completedFuture(snap) : db.create(...));
  ```
  или как обычный блокирующий код в отдельном потоке (в Java потоков много, а в JS в браузере — один).

## Итерация 4 — события и слушатели
Наш `addEventListener('offline', cb)` в Java называется **паттерн Observer / Listener**:
```java
public interface NetworkListener { void onChange(boolean online); }   // как наш cb
network.addListener(online -> { state.online = online; render(); });   // лямбда, как стрелочная функция в JS
```
Так же устроены кнопки в Android (`setOnClickListener`) и в Swing (`addActionListener`).

## Итерация 5 — версии и кэш
- Номер версии в Java обычно задаёт сборка: `<version>` в `pom.xml`, а в код он попадает через
  `getClass().getPackage().getImplementationVersion()` (как наш `APP_VERSION`, который подставляет esbuild).
- Запрос без кэша в Java (`java.net.http.HttpClient`) — заголовок `Cache-Control: no-cache`:
  ```java
  HttpRequest req = HttpRequest.newBuilder(URI.create(base + "version.json"))
      .header("Cache-Control", "no-cache").build();
  ```

## Итерация 6 — запрос к внешнему API
```java
HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(7)).build();
HttpRequest req = HttpRequest.newBuilder(URI.create(API + barcode + ".json"))
    .timeout(Duration.ofSeconds(7)).build();                       // как наш AbortController
String json = http.send(req, HttpResponse.BodyHandlers.ofString()).body();
Product p = new ObjectMapper().readValue(json, ProductResponse.class).product(); // JSON -> объект (Jackson)
```
В JS `r.json()` сразу даёт объект, а в Java обычно описывают класс (`record Product(String product_name, ...)`).

## Итерация 7 — словарь (Map)
Наш объект `{ itemId: количество }` в Java — это `Map<String, Integer>`:
```java
Map<String, Integer> lines = new LinkedHashMap<>();            // порядок добавления сохраняется
lines.merge(itemId, 1, Integer::sum);                           // как addToRun(id, 1)
for (Map.Entry<String, Integer> e : lines.entrySet()) { ... }   // как Object.entries(...)
int total = lines.values().stream().mapToInt(Integer::intValue).sum(); // как runTotal()
```

## Итерация 8 — раскладка
В вебе раскладку задаёт CSS, а не код. В Java-интерфейсах это делается кодом или XML:
JavaFX — `TilePane` / `GridPane`, Android — `RecyclerView` с `GridLayoutManager(context, 3)` (3 колонки).
Аналога «сколько влезет» (`auto-fill`) там нет, число колонок обычно считают сами: `ширина экрана / ширина карточки`.

## Итерация 9 — анимации
Наш `el.animate([...кадры], { duration: 320 })` в JavaFX выглядит так:
```java
ScaleTransition t = new ScaleTransition(Duration.millis(320), button);
t.setFromX(0.82); t.setFromY(0.82); t.setToX(1); t.setToY(1);
t.setInterpolator(Interpolator.SPLINE(.34, 1.56, .64, 1)); // та же «пружинная» кривая
t.play();
```
Конфетти — `AnimationTimer` с методом `handle(now)`: это аналог нашего `requestAnimationFrame` (вызывается каждый кадр).

## Итерация 10 — сортировка
Наш `(a, b) => (b.qty - a.qty) || a.name.localeCompare(b.name)` в Java — это `Comparator`:
```java
items.sort(Comparator.comparingInt(Item::qty).reversed()
                     .thenComparing(Item::name));
```
`.thenComparing` делает то же, что наш `||`: второе правило только при равенстве первого.

## Итерация 11 — метки на элементах
Наш `data-qty="<id>"` + `querySelectorAll` в JavaFX — это `node.setUserData(id)` (или `getProperties().put("qty", id)`)
и поиск по дереву сцены:
```java
scene.getRoot().lookupAll(".qty").stream()
     .filter(n -> id.equals(n.getUserData()))
     .forEach(n -> bump(n, delta));
```
А `onSheetRefresh(fn)` — обычный «слушатель» (`Runnable`), который главный экран вызывает после перерисовки.

## Итерация 12 — Promise из callback
Наш `new Promise(res => c.toBlob(res))` в Java — это `CompletableFuture`, который завершает callback:
```java
CompletableFuture<byte[]> f = new CompletableFuture<>();
canvas.toBlob(bytes -> f.complete(bytes));   // callback-API
byte[] jpeg = f.join();                      // как наш await
```

## Итерация 13 — нарезка списка на куски
Наш `arr.slice(i, i + 4)` в цикле с шагом 4 на Java — `subList`:
```java
for (int i = 0; i < list.size(); i += 4)
    groups.add(list.subList(i, Math.min(i + 4, list.size()))); // в Java край надо ограничить самому
```

## Итерация 14 — значение по умолчанию
Наш `THEMES.find(...) ?? DEFAULT` на Java — `Optional`:
```java
Theme t = themes.stream().filter(x -> x.id().equals(id)).findFirst()
                .orElse(defaultTheme);   // как ?? — запасной вариант, если не нашли
```

## Итерация 15 — параметры по умолчанию
В Java нет `logs = state.logs` в параметрах; делают перегрузку — два метода с одним именем:
```java
Map<String, List<Event>> recentEventsByDay(int limit) { return recentEventsByDay(limit, state.logs); }
Map<String, List<Event>> recentEventsByDay(int limit, Map<String, List<Event>> logs) { /* ... */ }
```

## Итерация 16 — обрезка по краю
В Java Swing то же самое: компонент внутри `JScrollPane` рисуется только в пределах видимой области (clip).
Тень «за краем» пропадёт — нужен отступ: `panel.setBorder(BorderFactory.createEmptyBorder(0, 0, 5, 4));`
## Итерация 17 — интерфейс и «пустая» реализация
Наш `createMemoryStorage` на Java — ещё одна реализация того же интерфейса:
```java
interface Storage { Data load(); void save(Data d); }
class MemoryStorage implements Storage {          // для демо
    private final Data seed; MemoryStorage(Data s) { seed = s; }
    public Data load() { return seed; }
    public void save(Data d) { /* ничего: демо не сохраняется */ }
}
```

## Итерация 18 — регулярное выражение
Наш `/^demo\/[\w-]+\.jpg$/.test(p)` на Java:
```java
boolean ok = p.matches("demo/[\\w-]+\\.jpg");   // matches() проверяет всю строку, ^ и $ не нужны
```

## Итерация 19 — прозрачность
В Java картинка с альфа-каналом — `BufferedImage.TYPE_INT_ARGB` (A = alpha):
```java
int argb = (alpha << 24) | (r << 16) | (g << 8) | b;   // alpha 0 — прозрачно, 255 — видно
img.setRGB(x, y, argb);
```

## Итерация 20 — издатель и подписчики
`onReport(fn)` на Java — список слушателей (паттерн Observer):
```java
List<Consumer<ErrorRecord>> subs = new ArrayList<>();
void onReport(Consumer<ErrorRecord> fn) { subs.add(fn); }
void report(ErrorRecord rec) { for (var fn : List.copyOf(subs)) fn.accept(rec); }
```

## Итерация 21 — выключить кнопку
В Swing у любой кнопки есть одно свойство, и событие выключенной кнопки не приходит само:
```java
sendButton.setEnabled(count > 0);   // как наш setEnabled($('waBtn'), count > 0)
```

## Итерация 22 — вернуть два значения
В Java нет деструктуризации объекта, зато есть `record` (и с Java 21 — разбор record в `instanceof`/`switch`):
```java
record ScanResult(String code, String why) {}
ScanResult r = readBarcode(file);
if (r instanceof ScanResult(String code, String why) && code.isEmpty()) showReason(why);
```

## Итерация 23 — JSON
В Java JSON читают библиотекой (Jackson) прямо в record:
```java
record Manifest(String name, String start_url, String display) {}
Manifest m = new ObjectMapper().readValue(new File("manifest.webmanifest"), Manifest.class);
```

## Итерация 24 — тест
`node:test` + `assert` — это JUnit на Java:
```java
@Test void takeOneSendsIncrement() {
    inventory.changeQty("i1", -1);
    assertEquals(Map.of("qty", -1), fakeCloud.lastPatch().inc());
}
```

## Итерация 25 — проверка данных на сервере
На Spring это была бы валидация на входе в контроллер — клиенту не доверяем:
```java
record Item(@NotBlank @Size(max = 120) String name, @Min(0) int qty) {}
@PutMapping("/items/{id}") void save(@PathVariable String id, @Valid @RequestBody Item item) { ... }
```

## Итерация 26 — копия объекта
`structuredClone(obj)` — глубокая копия. В Java по умолчанию тоже копируется только ссылка; глубокую копию делают
вручную, конструктором копирования или через сериализацию:
```java
Item copy = new Item(original.name(), original.qty());   // record неизменяемый — копировать часто не нужно вовсе
```

## Итерация 27 — роли
На Spring Security это аннотация над методом; проверка на сервере, как наши правила:
```java
enum Role { OWNER, EDITOR, VIEWER }
@PreAuthorize("@team.roleOf(#wsId, principal) != T(Role).VIEWER")
void changeQty(String wsId, String itemId, int delta) { ... }
```

## Итерация 28 — большое отдельно от маленького
В SQL фото тоже не держат в строке товара: отдельная таблица (или файл в хранилище) и ленивая загрузка:
```java
@Entity class Item { @Id String id; String name; int qty;
  @OneToOne(fetch = FetchType.LAZY) Photo photo; }      // фото грузится, только когда его попросят
@Entity class Photo { @Id String itemId; @Lob String data; boolean cut; }
```

## Итерация 29 — сначала скопировать, потом удалить
В Java то же самое делают в транзакции: если запись фото упала, откатывается и правка товара.
```java
@Transactional void movePhoto(Item it) { photos.save(new Photo(it.id(), it.photo())); items.save(it.withoutPhoto()); }
```
У нас транзакции между двумя документами с телефона нет, поэтому просто ждём «да» на первый шаг.

## Итерация 30 — поведение по платформе
На сервере Java то же решают по заголовку User-Agent, но лучше — флагом от клиента или отдельной стратегией:
```java
CameraGuard guard = ua.contains("iPhone") ? CameraGuard.NONE : new TimeoutGuard(Duration.ofSeconds(3));
```

## Итерация 31 — «что нового с прошлого раза»
На сервере с SQL это обычный запрос по времени записи, которое ставит сама база:
```java
// created_at TIMESTAMP DEFAULT now() — время ставит сервер, не клиент
List<Event> fresh = jdbc.query("SELECT * FROM events WHERE ws_id = ? AND created_at >= ?", mapper, wsId, mark.minusHours(1));
long newest = events.stream().mapToLong(Event::at).reduce(prev, Math::max);   // тот же reduce, что у нас в JS
```

## Итерация 32 — транзакция
В Spring то же самое — одна транзакция: если вторая запись упала, первая откатывается.
```java
@Transactional void move(String itemId, int d, Event e) { items.addQty(itemId, d); events.save(e); }
```

## Итерация 33 — проверка, откуда пришёл запрос
На своём сервере это фильтр, который проверяет токен до контроллера (как App Check перед Firestore):
```java
@Component class AppCheckFilter extends OncePerRequestFilter {
  protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain) throws IOException, ServletException {
    if (!appCheck.verify(req.getHeader("X-Firebase-AppCheck"))) { res.sendError(401); return; }
    chain.doFilter(req, res); } }
```

## Итерация 34 — «кто первый»
В Java то же самое — `CompletableFuture` с таймаутом и запасным значением:
```java
String page = fetchPage().completeOnTimeout(cachedPage(), 4, TimeUnit.SECONDS).join(); // сеть или копия через 4 с
```

## Итерация 35 — сквозные тесты
В Java то же делают JUnit + Testcontainers (настоящая база в контейнере) + Playwright for Java (браузер):
```java
@Test void twoPhonesOffline() { var a = phone(); var b = phone(); a.offline(); b.offline();
  a.minusOne("i1"); b.minusOne("i1"); a.online(); b.online(); assertEquals(8, db.qty("i1")); }
```

## Итерация 36 — проверка прав на входе
В Spring это одна аннотация над методом, и проверка срабатывает до его кода, откуда бы его ни вызвали:
```java
@PreAuthorize("hasAnyRole('OWNER','EDITOR')")
public void changeQty(String id, int delta) { ... }
```
А настоящая защита — на сервере, как у нас firestore.rules: клиенту верить нельзя.

## Итерация 37 — слушатель прокрутки
В Android (Java) то же самое — слушатель прокрутки списка, а решение вынесено в чистый метод, который легко тестировать:
```java
recycler.addOnScrollListener(new RecyclerView.OnScrollListener() {
  @Override public void onScrolled(RecyclerView rv, int dx, int dy) { pos = FabRule.next(pos, pos.y() + dy); fab.setVisibility(pos.away() ? GONE : VISIBLE); }
});
```
`FabRule.next` — как наш `nextFab`: только числа, без экрана, проверяется обычным JUnit.

## Итерация 38 — Map и блоки как интерфейс
`Map` в JS — это `HashMap` (точнее `LinkedHashMap`: порядок вставки сохраняется):
```java
Map<String, Integer> sold = new LinkedHashMap<>();
sold.merge(e.item(), -e.d(), Integer::sum);   // как m.set(id, (m.get(id) || 0) - e.d)
```
А блок Главной — это интерфейс `interface HomeBlock { String id(); String render(); }`, и `List<HomeBlock> BLOCKS` —
в Spring его собрали бы сами из всех `@Component`, которые реализуют интерфейс.

## Итерация 39 — переменная из переменной
CSS-переменные похожи на константы, которые собирают одна другую, только тема может подменить «нижнюю»:
```java
abstract class Theme { abstract String shade();                     // --shade
  String lift() { return "0 1px 2px " + shade() + ", 0 4px 14px " + shade(); } }   // --lift
class Minimal extends Theme { String shade() { return "rgba(17,17,26,.08)"; } }
```
Как `lift()` в наследнике сам берёт его `shade()`, так и `--lift` берёт `--shade` выбранной темы.

## Итерация 40 — поменять объект на месте
`Object.assign(line, stepLine(line, d))` — это как вызвать сеттеры у того же объекта, а не создать новый:
```java
Line next = OrderRules.step(line, d);   // чистая функция, легко тестировать
line.setOn(next.on()); line.setN(next.n());   // все, кто держит ссылку на line, видят новое
```

## Итерация 41 — сменить хранилище, не трогая остальное
Провайдер хранения — это интерфейс, а IndexedDB и localStorage — две его реализации:
```java
interface LocalStore { CompletableFuture<Data> load(); void save(Data d); }
class BrowserBox implements LocalStore { ... }      // local.js: ~5 МБ, отвечает сразу
class DeviceDb implements LocalStore { ... }        // device.js: IndexedDB, отвечает потом
LocalStore store = idbAvailable ? new DeviceDb(kv, legacy) : new BrowserBox();
```
`do { again = false; write(latest); } while (again);` — в Java пишется точно так же.

## Итерация 42 — класс как значение
В Java «положить класс в словарь и создать по имени» — это словарь фабрик (ссылки на конструкторы):
```java
Map<String, Function<String, AppCheckProvider>> PROVIDERS = Map.of(
    "v3", ReCaptchaV3Provider::new,  "enterprise", ReCaptchaEnterpriseProvider::new);
AppCheckProvider p = PROVIDERS.get(config.appCheckProvider()).apply(config.siteKey());
```
Оба класса реализуют один интерфейс, поэтому остальной код не знает, какой выбран.
