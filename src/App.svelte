<script lang="ts">
  import { tick } from 'svelte';
  import { answer, answerComparison, type Selection, type Step } from './lib/flow';
  import { isVeryHigh, label, LEVELS, word } from './lib/level';
  import { loadMoments, MAX_LENGTH, MOMENTS, saveMoments } from './lib/moments';
  import {
    basicIds,
    byGroup,
    countUse,
    isSetUp,
    learn,
    listed,
    loadMine,
    MIN_SIGNS,
    OWN_MAX_COUNT,
    OWN_MAX_LENGTH,
    saveMine,
    similar,
    TIMINGS,
    type Listed,
    type Mine,
    type Timing,
  } from './lib/mysigns';
  import { CALM_TEXT, GROUPS, isCalm, NOTHING, SIGNS, type GroupId } from './lib/signs';
  import { callFor, loadPerson, PERSON_MAX_LENGTH, personProblem, savePerson } from './lib/person';
  import { inApp } from './lib/platform';
  import { confirmed, deleteAll, storageReadable } from './lib/storage';
  import { storedItems } from './lib/stored';
  import {
    answerReview,
    cancelReminder,
    candidate,
    loadAssessments,
    reviewAvailable,
    reviewEnabled,
    setReview,
    when,
    type Assessment,
    type Fit,
  } from './lib/review';
  import {
    back as backStep,
    begin,
    go as goStep,
    refine as refineStep,
    saveFix,
    setLevel as setLevelStep,
    type Change,
    type Session,
  } from './lib/session';
  import { handle } from './lib/signals';
  import { cancelNudges, INTERVALS, nudgeAvailable, nudgeHours, replanNudges, setNudge } from './lib/nudge';
  import { onUpdate } from './lib/update';

  let moments = $state(loadMoments());
  let person = $state(loadPerson());
  let mine = $state(loadMine());
  /** Nur für „Deine Daten“. Wird beim Öffnen gelesen, nicht bei jedem Zeichnen (Issue #89). */
  let assessments = $state.raw<Assessment[]>([]);
  /** Die Zeichen des Nutzers, oder die kurze Auswahl vor der Einrichtung. */
  const list = $derived(listed(mine));
  const groups = $derived(byGroup(list));
  let selected = $state<string[]>([]);
  /** Welche Seite der Auswahl offen ist: eine pro Gruppe. */
  let pickPage = $state(0);
  let calm = $state(false);
  let session = $state.raw<Session>(begin());
  const step = $derived(session.step);
  const history = $derived(session.history);
  let view = $state<'flow' | 'menu' | 'setup' | 'signs' | 'data' | 'review' | 'saved'>('flow');
  /** Wie lange „Gespeichert“ stehen bleibt, bevor die App von vorn beginnt (Issue #134). */
  const SAVED_MS = 2000;
  let savedTimer: ReturnType<typeof setTimeout> | undefined;
  let wantsReview = $state(reviewEnabled());
  let wantsNudge = $state(nudgeHours());
  let review = $state.raw<{ of: Assessment; part: 'passt' | 'verraten' | 'danke'; direction: -1 | 0 | 1; signs: Listed[] } | null>(null);

  // Einrichtung der Zeichen: Seite 0 erklärt, 1 bis 4 je eine Gruppe, 5 eigene Zeichen, 6 grobe Einordnung.
  type Draft = Omit<Mine, 'known'> & { known: string[] };
  const LAST_PAGE = GROUPS.length + 2;
  let draft = $state<Draft>({ known: [], own: [], timing: {}, learned: {}, used: {} });
  let page = $state(0);
  /**
   * Eine unterbrochene Einrichtung geht beim nächsten Öffnen dort weiter, wo sie aufgehört hat (Issue #95).
   * Nur im Speicher: Beendet Android die App, beginnt sie von vorn.
   */
  let paused: { choices: Pick<Draft, 'known' | 'own' | 'timing'>; page: number } | null = null;
  let untouched = '';
  let ownText = $state('');
  let ownGroup = $state<GroupId>('koerper');
  let ownTiming = $state<Timing>('viel');
  let ownField = $state<HTMLInputElement>();
  let problem = $state('');
  let deleting = $state<'nein' | 'fragen' | 'fertig'>('nein');
  let phoneField = $state<HTMLInputElement>();
  let keepButton = $state<HTMLButtonElement>();
  let heading = $state<HTMLElement>();
  /** Lädt die neue Version, sobald eine bereitliegt (Issue #88). */
  let update = $state<(() => void) | null>(null);
  onUpdate((apply) => (update = apply));

  // Screenreader lesen nach jedem Wechsel die neue Überschrift.
  /** Nach dem Zeichnen, damit die neue Überschrift schon da ist. */
  function focusHeading() {
    void tick().then(() => {
      heading?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    });
  }
  function apply(change: Change) {
    session = change.session;
    mine = change.mine;
  }
  function go(next: Step) {
    session = goStep(session, next);
    // Der Abstand zählt ab der letzten Einschätzung (Issue #138).
    if (next.kind === 'result') replanNudges();
    focusHeading();
  }
  function back() {
    const change = backStep(session, mine);
    if (!change) return;
    apply(change);
    focusHeading();
  }
  function restart() {
    // Sonst setzt ein noch laufender Wechsel nach „Gespeichert“ eine neue Einschätzung zurück.
    clearTimeout(savedTimer);
    session = begin();
    review = null;
    selected = [];
    calm = false;
    pickPage = 0;
    view = 'flow';
    focusHeading();
  }
  function refine(to: Listed) {
    apply(refineStep(session, mine, to));
    focusHeading();
  }
  function setLevel(level: number) {
    apply(setLevelStep(session, mine, level));
    problem = '';
    if (step.kind === 'result' && isVeryHigh(step.range)) focusHeading();
  }
  /** Erst hier wird die Korrektur gespeichert. Danach deutlich „Gespeichert“ und zurück zum Anfang (Issue #134). */
  async function saveLevel() {
    if (!(await confirmed(() => saveFix(session)))) {
      problem = `Speichern hat nicht geklappt. ${inApp ? 'Starte die App neu und versuch es noch einmal.' : 'Vielleicht sperrt der Browser den Speicher.'}`;
      return;
    }
    problem = '';
    view = 'saved';
    focusHeading();
    savedTimer = setTimeout(restart, SAVED_MS);
  }
  function openMenu() {
    view = 'menu';
    problem = '';
    focusHeading();
  }
  function edit() {
    view = 'setup';
    problem = '';
    focusHeading();
  }
  function showData() {
    reload();
    view = 'data';
    problem = '';
    deleting = 'nein';
    focusHeading();
  }
  /** Zurück zu dem Screen, von dem aus die Daten geöffnet wurden. */
  function closeData() {
    if (deleting === 'fertig') return restart();
    view = 'flow';
    focusHeading();
  }
  function reload() {
    mine = loadMine();
    moments = loadMoments();
    person = loadPerson();
    assessments = loadAssessments();
    wantsReview = reviewEnabled();
    wantsNudge = nudgeHours();
  }
  function cancelSetup() {
    reload();
    openMenu();
  }
  /** Die Zeichen einer früheren Einschätzung, soweit es sie in der Liste noch gibt. */
  function resolve(ids: readonly string[]): Listed[] {
    const byId = new Map(listed(mine).map((s) => [s.id, s]));
    return ids.flatMap((id) => {
      const s = byId.get(id);
      if (s) return [s];
      return id === NOTHING.id
        ? [{ id, text: NOTHING.text, group: NOTHING.group, weight: NOTHING.weight, base: NOTHING.weight, own: false, uses: 0 }]
        : [];
    });
  }
  function openReview() {
    reload();
    const of = candidate(loadAssessments());
    restart();
    if (!of) return;
    review = { of, part: 'passt', direction: 0, signs: resolve(of.signs) };
    view = 'review';
  }
  /** „Es war mehr“ oder „weniger“ verschiebt die drei stärksten Zeichen dieser Einschätzung. */
  function teach(ids: readonly string[], direction: -1 | 1) {
    mine = learn(mine, ids, direction);
    saveMine(mine);
  }
  function judge(fit: Fit) {
    if (!review) return;
    answerReview(review.of.at, { fit });
    const direction = fit === 'mehr' ? 1 : fit === 'weniger' ? -1 : 0;
    if (direction) teach(review.of.signs.slice(0, 3), direction);
    review = { ...review, direction, part: fit === 'unklar' || review.signs.length === 0 ? 'danke' : 'verraten' };
    focusHeading();
  }
  function reveal(sign: string) {
    if (!review) return;
    answerReview(review.of.at, { sign });
    if (review.direction && sign !== 'unklar') teach([sign], review.direction);
    review = { ...review, part: 'danke' };
    focusHeading();
  }

  // Zeichen wählen
  function toggle(id: string) {
    calm = false;
    selected = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
  }
  function toggleCalm() {
    calm = !calm;
    if (calm) selected = [];
  }
  /** Die offene Seite, auch wenn sich die Liste geändert hat. */
  const shown = $derived(Math.max(0, Math.min(pickPage, groups.length - 1)));
  /** „Nichts“ und „ruhig“ stehen für sich: Dann geht es gleich zum Ergebnis. */
  const alone = $derived(calm || selected.includes(NOTHING.id));
  const lastPage = $derived(shown >= groups.length - 1);
  function turn(by: -1 | 1) {
    pickPage = shown + by;
    focusHeading();
  }
  const choose = (selection: Selection) => go(answer(step, selection, list, moments));
  const finish = () => {
    if (!calm && selected.length) {
      mine = countUse(mine, selected);
      saveMine(mine);
    }
    choose(calm ? { kind: 'calm' } : { kind: 'signs', ids: selected });
  };

  // Einrichtung der Zeichen
  function openSigns() {
    const m = loadMine();
    draft = { known: m.known ?? basicIds(), own: m.own, timing: m.timing, learned: m.learned, used: m.used };
    untouched = JSON.stringify(draft);
    // Gelerntes und Genutztes immer frisch, sie können sich seit der Unterbrechung geändert haben.
    if (paused) draft = { ...draft, ...paused.choices };
    page = paused?.page ?? 0;
    ownText = '';
    problem = '';
    view = 'signs';
    focusHeading();
  }
  function goPage(next: number) {
    page = next;
    problem = '';
    focusHeading();
  }
  const toggleKnown = (id: string) => (draft.known = draft.known.includes(id) ? draft.known.filter((x) => x !== id) : [...draft.known, id]);
  function addOwn() {
    const text = ownText.trim();
    const same = (t: string) => t.toLocaleLowerCase('de-DE') === text.toLocaleLowerCase('de-DE');
    if (!text) problem = 'Schreib zuerst auf, was du bei dir bemerkst.';
    else if (draft.own.length >= OWN_MAX_COUNT) problem = `Mehr als ${OWN_MAX_COUNT} eigene Zeichen gehen nicht.`;
    else if (SIGNS.some((s) => same(s.text)) || draft.own.some((o) => same(o.text))) problem = 'Dieses Zeichen gibt es schon.';
    else {
      draft.own = [...draft.own, { id: `own-${Date.now().toString(36)}-${draft.own.length}`, text, group: ownGroup, timing: ownTiming }];
      ownText = '';
      problem = '';
    }
    if (problem) ownField?.focus();
  }
  const removeOwn = (id: string) => (draft.own = draft.own.filter((o) => o.id !== id));
  /** Zeichen der Gruppe, die der Nutzer kennt, mit seiner Einordnung. Ohne ruhige Zeichen (Issue #136). */
  function ratable(group: GroupId): { id: string; text: string; own: boolean; timing?: Timing }[] {
    const standard = SIGNS.filter((s) => s.group === group && draft.known.includes(s.id) && !isCalm(s.id)).map((s) => ({
      id: s.id,
      text: s.text,
      own: false,
      timing: draft.timing[s.id],
    }));
    const own = draft.own.filter((o) => o.group === group).map((o) => ({ id: o.id, text: o.text, own: true, timing: o.timing }));
    return [...standard, ...own];
  }
  function rate(row: { id: string; own: boolean }, timing: Timing) {
    if (row.own) draft.own = draft.own.map((o) => (o.id === row.id ? { ...o, timing } : o));
    else if (draft.timing[row.id] === timing) delete draft.timing[row.id];
    else draft.timing[row.id] = timing;
  }
  async function saveSigns() {
    if (draft.known.length + draft.own.length < MIN_SIGNS) {
      problem = `Wähle mindestens ${MIN_SIGNS} Zeichen, die du kennst.`;
      return;
    }
    if (await confirmed(() => saveMine({ ...draft }))) {
      paused = null;
      mine = loadMine();
      restart();
    } else
      problem = `Speichern hat nicht geklappt. ${inApp ? 'Starte die App neu und versuch es noch einmal.' : 'Vielleicht sperrt der Browser den Speicher.'}`;
  }
  const nextPage = () => (page < LAST_PAGE ? goPage(page + 1) : saveSigns());
  function leaveSigns() {
    const { known, own, timing } = $state.snapshot(draft);
    paused = page > 0 || JSON.stringify(draft) !== untouched ? { choices: { known, own, timing }, page } : null;
    openMenu();
  }
  function discardSigns() {
    paused = null;
    openMenu();
  }
  async function save() {
    if (personProblem(person)) {
      problem = 'Diese Telefonnummer lässt sich nicht wählen. Bitte prüf sie noch einmal.';
      phoneField?.focus();
      return;
    }
    // Beide Teile schreiben, auch wenn der erste scheitert.
    const ok = await confirmed(() => [saveMoments(moments), savePerson(person)].every(Boolean));
    if (ok && reviewAvailable() && wantsReview !== reviewEnabled() && !(await setReview(wantsReview))) {
      wantsReview = false;
      problem =
        'Dein Handy erlaubt dieser App keine Mitteilungen. Du kannst das in den Android-Einstellungen ändern. Alles andere ist gespeichert.';
      return;
    }
    if (ok && nudgeAvailable() && wantsNudge !== nudgeHours() && !(await setNudge(wantsNudge))) {
      wantsNudge = nudgeHours();
      problem =
        'Dein Handy erlaubt dieser App keine Mitteilungen. Du kannst das in den Android-Einstellungen ändern. Alles andere ist gespeichert.';
      return;
    }
    if (ok) restart();
    else
      problem = `Speichern hat nicht geklappt. ${inApp ? 'Starte die App neu und versuch es noch einmal.' : 'Vielleicht sperrt der Browser den Speicher.'}`;
  }
  async function askDelete() {
    deleting = 'fragen';
    problem = '';
    await tick();
    keepButton?.focus();
  }
  async function confirmDelete() {
    if (await confirmed(deleteAll)) {
      paused = null;
      void cancelReminder();
      void cancelNudges();
      reload();
      deleting = 'fertig';
      focusHeading();
    } else {
      // Ein Teil kann schon gelöscht sein.
      reload();
      deleting = 'nein';
      problem = `Löschen hat nicht geklappt. ${inApp ? 'Du kannst die Daten dieser App auch in den Android-Einstellungen löschen.' : 'Du kannst die Daten dieser Seite auch im Browser löschen.'}`;
    }
  }
  // Zurück-Geste und Kachel der Android-App
  handle({
    back() {
      if (view === 'data') closeData();
      else if (view === 'setup') cancelSetup();
      else if (view === 'menu') restart();
      else if (view === 'signs') {
        if (page > 0) goPage(page - 1);
        else leaveSigns();
      } else if (view === 'review' || view === 'saved') restart();
      else if (history.length) back();
      else return false;
      return true;
    },
    start() {
      reload();
      restart();
    },
    review: openReview,
  });
</script>

<main>
  {#if view === 'data'}
    {#if deleting === 'fertig'}
      <h1 bind:this={heading} tabindex="-1">Alles gelöscht.</h1>
      <p class="muted lead">Auf diesem Gerät ist nichts mehr von dir gespeichert.</p>
      <div class="space"></div>
      <button class="primary" onclick={closeData}>Weiter</button>
    {:else}
      {@const items = storedItems(moments, person, assessments, mine)}
      <h1 bind:this={heading} tabindex="-1">Deine Daten</h1>
      {#if !storageReadable()}
        <p class="muted lead">
          Der Speicher lässt sich gerade nicht lesen. Starte die App neu. Hilft das nicht, kannst du die Daten dieser App in den
          Android-Einstellungen löschen.
        </p>
      {:else if items.length}
        <p class="muted lead">Das ist auf diesem Gerät gespeichert. Es verlässt das Gerät nicht.</p>
        <ul class="stored">
          {#each items as item (item)}<li>{item}</li>{/each}
        </ul>
      {:else}
        <p class="muted lead">Auf diesem Gerät ist nichts von dir gespeichert.</p>
      {/if}
      <div class="space"></div>
      {#if problem}<p class="problem" role="alert">{problem}</p>{/if}
      {#if deleting === 'fragen'}
        <p class="problem" id="delete-question">Wirklich alles löschen? Das lässt sich nicht rückgängig machen.</p>
        <div class="row">
          <button class="quiet" bind:this={keepButton} aria-describedby="delete-question" onclick={() => (deleting = 'nein')}>
            Behalten
          </button>
          <button class="quiet" onclick={confirmDelete}>Ja, löschen</button>
        </div>
      {:else if items.length}
        <button class="quiet" onclick={askDelete}>Alles löschen</button>
      {/if}
      <button class="quiet" onclick={closeData}>Zurück</button>
    {/if}
  {:else if view === 'saved'}
    <div class="saved" role="status">
      <span class="tick" aria-hidden="true">✓</span>
      <h1 bind:this={heading} tabindex="-1">Gespeichert</h1>
      <p class="muted lead">Es geht gleich von vorn los.</p>
    </div>
    <button class="quiet" onclick={restart}>Jetzt neu einschätzen</button>
  {:else if view === 'review' && review}
    {#if review.part === 'passt'}
      <p class="muted lead">{when(review.of.at)}</p>
      <h1 bind:this={heading} tabindex="-1">Das war eine <span class="nowrap">{label(review.of)}.</span> Passt das im Rückblick?</h1>
      <div class="space"></div>
      <button class="choice" onclick={() => judge('mehr')}>Es war mehr</button>
      <button class="choice" onclick={() => judge('passt')}>Passt</button>
      <button class="choice" onclick={() => judge('weniger')}>Es war weniger</button>
      <div class="row">
        <button class="quiet" onclick={restart}>Lieber neu einschätzen</button>
        <button class="quiet" onclick={() => judge('unklar')}>Weiß nicht mehr</button>
      </div>
    {:else if review.part === 'verraten'}
      <h1 bind:this={heading} tabindex="-1">Was hat dich am ehesten verraten?</h1>
      <div class="space"></div>
      {#each review.signs.slice(0, 5) as s (s.id)}<button class="choice small" onclick={() => reveal(s.id)}>{s.text}</button>{/each}
      <button class="quiet" onclick={() => reveal('unklar')}>Weiß nicht</button>
    {:else}
      <h1 bind:this={heading} tabindex="-1">Danke, das war alles.</h1>
      <div class="space"></div>
      <button class="quiet" onclick={restart}>Neu einschätzen</button>
    {/if}
  {:else if view === 'menu'}
    <h1 bind:this={heading} tabindex="-1">Einrichten</h1>
    <p class="muted">Hier passt du die App an dich an. Alles bleibt auf diesem Gerät.</p>
    <button class="choice" onclick={openSigns}>Meine Zeichen</button>
    <p class="muted small">Welche Zeichen du von dir kennst, eigene dazu, und wann du sie merkst.</p>
    <button class="choice" onclick={edit}>Momente und Anruf</button>
    <p class="muted small">Drei Momente zum Vergleichen, eine Person zum Anrufen, Rückblick am nächsten Tag.</p>
    <div class="space"></div>
    <button class="quiet" onclick={showData}>Deine Daten</button>
    <button class="quiet" onclick={restart}>Zurück</button>
  {:else if view === 'signs'}
    {#if page > 0}
      <div class="progress">
        <span>Schritt {page} von {LAST_PAGE}</span>
        <span class="bars" aria-hidden="true">
          {#each { length: LAST_PAGE } as _, i (i)}<i class:on={i < page}></i>{/each}
        </span>
      </div>
    {/if}
    {#if page === 0}
      <h1 bind:this={heading} tabindex="-1">Meine Zeichen</h1>
      <p class="muted">
        Die App fragt dich im Moment nicht nach einer Zahl. Sie zeigt dir Zeichen, und du tippst an, was gerade da ist. Aus dem, was du
        antippst, schließt sie im Hintergrund auf deine Anspannung.
      </p>
      <p class="muted">Damit die Liste zu dir passt, richtest du sie einmal ein:</p>
      <ul class="levels">
        <li><strong>1. Was kennst du?</strong><span>Du tippst an, was du von dir kennst. Das wird deine Liste.</span></li>
        <li><strong>2. Eigene Zeichen</strong><span>Du ergänzt, was in der Liste fehlt, mit deinen eigenen Worten.</span></li>
        <li><strong>3. Wann merkst du es?</strong><span>Optional. Du sagst grob, ob du ein Zeichen früh oder erst spät merkst.</span></li>
      </ul>
      <p class="muted small">Die Einordnung der App ist ein Entwurf und fachlich nicht geprüft. Sie stellt keine Diagnose.</p>
      <div class="space"></div>
      <div class="bar">
        <button class="primary" onclick={() => goPage(1)}>Los geht’s</button>
        <button class="quiet" onclick={leaveSigns}>Später</button>
      </div>
    {:else if page <= GROUPS.length}
      {@const group = GROUPS[page - 1]!}
      {@const all = SIGNS.filter((s) => s.group === group.id)}
      <h1 bind:this={heading} tabindex="-1">{group.name}</h1>
      <p class="muted">{group.intro}</p>
      <p class="muted">
        Tipp an, was du schon einmal bei dir bemerkt hast. Es geht nicht um jetzt. Was du nicht kennst, lässt du aus. {all.filter((s) =>
          draft.known.includes(s.id),
        ).length} von {all.length} gewählt.
      </p>
      <div class="chips" role="group" aria-label={group.name}>
        {#each all as s (s.id)}
          <button class="chip" aria-pressed={draft.known.includes(s.id)} onclick={() => toggleKnown(s.id)}>{s.text}</button>
        {/each}
      </div>
    {:else if page === GROUPS.length + 1}
      <h1 bind:this={heading} tabindex="-1">Eigene Zeichen</h1>
      <p class="muted">Fehlt etwas, das du bei dir bemerkst? Schreib es so auf, wie du es nennst. Das ist optional.</p>
      <label>
        Mein Zeichen
        <input
          type="text"
          autocomplete="off"
          maxlength={OWN_MAX_LENGTH}
          placeholder="Zum Beispiel: Ohren glühen"
          bind:this={ownField}
          bind:value={ownText}
        />
      </label>
      <p class="muted small">Wo gehört es hin?</p>
      <div class="chips" role="group" aria-label="Gruppe">
        {#each GROUPS as g (g.id)}<button class="chip small" aria-pressed={ownGroup === g.id} onclick={() => (ownGroup = g.id)}>
            {g.name}
          </button>{/each}
      </div>
      <p class="muted small">Wann merkst du es?</p>
      <div class="chips" role="group" aria-label="Wann merkst du es?">
        {#each TIMINGS as t (t.id)}<button class="chip small" aria-pressed={ownTiming === t.id} onclick={() => (ownTiming = t.id)}>
            {t.label}
          </button>{/each}
      </div>
      {#if problem}<p class="problem" role="alert">{problem}</p>{/if}
      <button class="quiet" onclick={addOwn}>Hinzufügen</button>
      {#if draft.own.length}
        <h2>Deine eigenen Zeichen</h2>
        <ul class="stored">
          {#each draft.own as o (o.id)}
            <li class="own">
              <span>{o.text}</span><button class="link" aria-label={`${o.text} entfernen`} onclick={() => removeOwn(o.id)}>
                Entfernen
              </button>
            </li>
          {/each}
        </ul>
      {/if}
    {:else}
      <h1 bind:this={heading} tabindex="-1">Wann merkst du das?</h1>
      <p class="muted">
        Optional. Sag grob, wann du ein Zeichen bei dir bemerkst. <strong>Früh</strong>: schon wenn es gerade anfängt.
        <strong>Wenn es viel ist</strong>: wenn es richtig viel wird. <strong>Erst spät</strong>: erst wenn fast nichts mehr geht.
        <strong>Am Limit</strong>: erst wenn gar nichts mehr geht. Wer das antippt, bekommt gleich „sehr hoch“.
      </p>
      <p class="muted">Was du offen lässt, ordnet die App selbst ein. Mit der Zeit lernt sie aus deinem Rückblick dazu.</p>
      {#each GROUPS as g (g.id)}
        {@const rows = ratable(g.id)}
        {#if rows.length}
          <h2 class="grp">{g.name}</h2>
          {#each rows as r (r.id)}
            <div class="rate">
              <span>{r.text}</span>
              <div class="chips" role="group" aria-label={`Wann merkst du: ${r.text}`}>
                {#each TIMINGS as t (t.id)}<button class="chip small" aria-pressed={r.timing === t.id} onclick={() => rate(r, t.id)}>
                    {t.label}
                  </button>{/each}
              </div>
            </div>
          {/each}
        {/if}
      {/each}
    {/if}
    {#if page > 0}
      <div class="space"></div>
      {#if problem && page !== GROUPS.length + 1}<p class="problem" role="alert">{problem}</p>{/if}
      <div class="bar">
        <div class="row">
          <button class="quiet" onclick={() => goPage(page - 1)}>Zurück</button>
          <button class="primary" onclick={nextPage}>{page === LAST_PAGE ? 'Fertig und speichern' : 'Weiter'}</button>
        </div>
      </div>
      <div class="row">
        <button class="link" onclick={leaveSigns}>Später weitermachen</button>
        <button class="link" onclick={discardSigns}>Verwerfen</button>
      </div>
    {/if}
  {:else if view === 'setup'}
    <h1 bind:this={heading} tabindex="-1">Denk an drei Momente</h1>
    <p class="muted">Nimm echte Momente, an die du dich gut erinnerst. Einer reicht für den Anfang.</p>
    {#each MOMENTS as m (m.id)}
      <label>
        {m.label}
        <textarea rows="2" maxlength={MAX_LENGTH} placeholder="Ort, Tag, was passiert ist" bind:value={moments[m.id]}></textarea>
      </label>
    {/each}

    <h2>Wen möchtest du anrufen können?</h2>
    <p class="muted">Der Knopf erscheint nur bei sehr hoher Anspannung. Du kannst das leer lassen.</p>
    <label>
      Name
      <input type="text" autocomplete="off" maxlength={PERSON_MAX_LENGTH} bind:value={person.name} />
    </label>
    <label>
      Telefonnummer
      <input
        type="tel"
        autocomplete="off"
        maxlength={PERSON_MAX_LENGTH}
        bind:this={phoneField}
        bind:value={person.phone}
        aria-invalid={problem !== '' && personProblem(person) !== null}
      />
    </label>
    {#if reviewAvailable()}
      <h2>Am nächsten Tag zurückschauen?</h2>
      <label class="switch">
        <input type="checkbox" bind:checked={wantsReview} />
        Rückblick per Mitteilung
      </label>
      <p class="muted">
        Zwei kurze Fragen, ob das Level gepasst hat. Dafür merkt sich die App deine Einschätzungen. Nach sehr hoher Anspannung fragt sie
        nicht.
      </p>
    {/if}
    {#if nudgeAvailable()}
      <h2>Regelmäßig nachfragen?</h2>
      <label>
        Nach einer Einschätzung fragen
        <select bind:value={wantsNudge}>
          {#each INTERVALS as i (i.hours)}<option value={i.hours}>{i.text}</option>{/each}
        </select>
      </label>
      <p class="muted">Per Mitteilung, gezählt ab deiner letzten Einschätzung. Zwischen 20 und 9 Uhr fragt die App nicht.</p>
    {/if}
    <p class="muted">Alles bleibt auf diesem Gerät.</p>

    <div class="space"></div>
    {#if problem}<p class="problem" role="alert">{problem}</p>{/if}
    <button class="primary" onclick={save}>Speichern</button>
    <button class="quiet" onclick={cancelSetup}>Abbrechen</button>
  {:else if step.kind === 'pick'}
    {@const g = groups[shown]}
    <p class="muted lead">Was ist gerade da?{groups.length > 1 ? ` · ${shown + 1} von ${groups.length}` : ''}</p>
    <h1 bind:this={heading} tabindex="-1">{g?.group.name ?? 'Was ist gerade da?'}</h1>
    {#if shown === 0}
      <p class="muted">Tipp an, was du bemerkst. Du kannst mehrere wählen.</p>
      {#if !isSetUp(mine)}
        <p class="muted small">Das sind Beispiele. Unter „Einrichten“ stellst du deine eigene Liste zusammen.</p>
      {/if}
      <div class="chips" role="group" aria-label="Oder">
        <button class="chip" aria-pressed={selected.includes(NOTHING.id)} onclick={() => toggle(NOTHING.id)}>{NOTHING.text}</button>
        <button class="chip" aria-pressed={calm} onclick={toggleCalm}>{CALM_TEXT}</button>
      </div>
      <!-- Nur vor der ersten Auswahl, damit kein Neuladen eine Einschätzung unterbricht (Issue #88). -->
      {#if update && history.length === 0 && selected.length === 0 && !calm}
        <button class="quiet" onclick={update}>Neue Version da · neu laden</button>
      {/if}
    {/if}
    {#if g}
      <p class="muted">{g.group.intro}</p>
      <div class="chips" role="group" aria-label={g.group.name}>
        {#each g.items as sign (sign.id)}
          <button class="chip" aria-pressed={selected.includes(sign.id)} onclick={() => toggle(sign.id)}>{sign.text}</button>
        {/each}
      </div>
    {/if}
    {#if !lastPage && !alone && selected.length}
      <button class="link" onclick={finish}>Fertig, das reicht</button>
    {/if}
    <div class="space"></div>
    <div class="bar">
      <div class="row">
        {#if shown > 0}
          <button class="quiet" onclick={() => turn(-1)}>Zurück</button>
        {:else if history.length}
          <button class="quiet" onclick={back}>Zurück</button>
        {/if}
        <button class="quiet" onclick={() => choose({ kind: 'unknown' })}>Weiß nicht</button>
        {#if lastPage || alone}
          <button class="primary" disabled={!calm && selected.length === 0} onclick={finish}>Fertig</button>
        {:else}
          <button class="primary" onclick={() => turn(1)}>Weiter</button>
        {/if}
      </div>
    </div>
    <button class="link" onclick={openMenu}>Einrichten</button>
  {:else if step.kind === 'compare'}
    <p class="muted lead">Fühlt es sich an wie hier?</p>
    <h1 class="moment" bind:this={heading} tabindex="-1">{step.anchor.text}</h1>
    <div class="space"></div>
    <button class="choice" onclick={() => go(answerComparison(step, 'mehr'))}>Mehr</button>
    <button class="choice" onclick={() => go(answerComparison(step, 'gleich'))}>Ungefähr so</button>
    <button class="choice" onclick={() => go(answerComparison(step, 'weniger'))}>Weniger</button>
    <div class="row">
      <button class="quiet" onclick={back}>Zurück</button>
      <button class="quiet" onclick={() => go(answerComparison(step, null))}>Weiß nicht</button>
    </div>
  {:else if step.kind === 'result'}
    {@const veryHigh = isVeryHigh(step.range)}
    {@const call = veryHigh ? callFor(person) : null}
    {@const nearby = veryHigh
      ? []
      : similar(
          mine,
          step.signs.map((s) => s.id),
        )}
    <h1 class="plain muted" bind:this={heading} tabindex="-1">Deine Anspannung</h1>
    <div aria-live="polite">
      <p class="number">{label(step.range)}</p>
      <p class="word">{word(step.range)}</p>
    </div>
    <p class="muted note">{veryHigh ? 'Mehr musst du gerade nicht herausfinden.' : step.note}</p>
    {#if !veryHigh && step.signs.length}
      <ul class="picked">
        {#each step.signs.slice(0, 6) as sign (sign.id)}<li>{sign.text}</li>{/each}
      </ul>
      {#if step.signs.length > 6}<p class="muted small">und {step.signs.length - 6} weitere</p>{/if}
      {#if nearby.length}
        <h2>Passt etwas davon genauer?</h2>
        <p class="muted small">Statt „{step.signs[0]!.text}“:</p>
        <div class="chips">
          {#each nearby as s (s.id)}<button class="chip" onclick={() => refine(s)}>{s.text}</button>{/each}
        </div>
      {/if}
    {/if}
    <div class="space"></div>
    {#if call}<a class="primary" href={call.href}>{call.label}</a>{/if}
    <h2>{veryHigh ? 'Stimmt das nicht? Tippe das Level an, das es trifft.' : 'Passt das? Tippe das Level an, das es trifft.'}</h2>
    <ul class="scale">
      {#each LEVELS as l (l.level)}
        {@const inside = l.level >= step.range.low && l.level <= step.range.high}
        <li>
          <button class="level" class:inside aria-pressed={inside} onclick={() => setLevel(l.level)}>
            <strong>{l.level}</strong><span>{l.text}</span>
          </button>
        </li>
      {/each}
    </ul>
    <p class="muted small">Die App lernt daraus, welche Zeichen bei dir wie stark sind.</p>
    {#if session.fix}
      {#if problem}<p class="problem" role="alert">{problem}</p>{/if}
      <button class="primary" onclick={saveLevel}>Speichern</button>
    {/if}
    <div class="row">
      <button class="quiet" onclick={back}>Zurück</button>
      <button class="quiet" onclick={restart}>Neu einschätzen</button>
    </div>
    {#if !veryHigh}
      <button class="quiet" onclick={openMenu}>Einrichten</button>
    {/if}
    <button class="link" onclick={showData}>Deine Daten</button>
  {:else}
    <h1 bind:this={heading} tabindex="-1">Das lässt sich gerade nicht greifen.</h1>
    <p class="muted lead">Auch das ist in Ordnung. Versuch es später noch einmal.</p>
    <div class="space"></div>
    <div class="row">
      <button class="quiet" onclick={back}>Zurück</button>
      <button class="quiet" onclick={restart}>Neu einschätzen</button>
    </div>
    <button class="quiet" onclick={openMenu}>Einrichten</button>
    <button class="link" onclick={showData}>Deine Daten</button>
  {/if}
</main>

<style>
  main {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    max-width: 30rem;
    min-height: 100dvh;
    margin: 0 auto;
    padding: max(2rem, env(safe-area-inset-top) + 1rem) 1.25rem max(1.5rem, env(safe-area-inset-bottom) + 0.5rem);
  }
  h1 {
    font-size: 2.1rem;
    line-height: 1.2;
    text-wrap: balance;
    overflow-wrap: anywhere;
  }
  h1.moment {
    font-size: 2.5rem;
  }
  h1.plain {
    font-size: 1.35rem;
    font-weight: 400;
  }
  .muted {
    color: var(--muted);
    font-size: 1.25rem;
    line-height: 1.4;
  }
  .lead {
    font-size: 1.4rem;
  }
  .space {
    flex: 1;
  }
  .progress {
    display: flex;
    align-items: center;
    gap: 1.25rem;
    font-size: 1.35rem;
    color: var(--muted);
  }
  .bars {
    display: flex;
    flex: 1;
    gap: 6px;
  }
  .bars i {
    flex: 1;
    height: 6px;
    border-radius: 3px;
    background: var(--line);
  }
  .bars i.on {
    background: var(--accent);
  }
  .choice {
    min-height: 5.75rem;
    border-radius: 20px;
    background: var(--card);
    font-size: 1.6rem;
    font-weight: 700;
  }
  h2 {
    margin: 1.5rem 0 0;
    font-size: 1.6rem;
    line-height: 1.2;
  }
  a.primary {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0.75rem 1rem;
    text-align: center;
    text-decoration: none;
    overflow-wrap: anywhere;
  }
  .saved {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1rem;
    text-align: center;
  }
  .tick {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 7rem;
    height: 7rem;
    border-radius: 50%;
    background: var(--accent);
    color: var(--ground);
    font-size: 4rem;
    font-weight: 700;
  }
  .primary {
    min-height: 4.5rem;
    border-radius: 20px;
    background: var(--accent);
    color: var(--ground);
    font-size: 1.5rem;
    font-weight: 700;
  }
  .row {
    display: flex;
    gap: 0.75rem;
  }
  .quiet {
    flex: 1 1 0;
    min-height: 3.75rem;
    padding: 0.4rem 0.6rem;
    border: 2px solid var(--line);
    border-radius: 18px;
    background: none;
    font-size: 1.2rem;
    line-height: 1.15;
  }
  main > .quiet {
    flex: none;
  }
  .number {
    font-size: 7.75rem;
    font-weight: 700;
    line-height: 1;
    letter-spacing: -0.03em;
  }
  .word {
    font-size: 1.7rem;
    font-weight: 700;
  }
  .note {
    min-height: 2.8em;
  }
  ul {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    grid-template-columns: 6.5rem minmax(0, 1fr);
    gap: 0.75rem;
    align-items: center;
    min-height: 2.5rem;
    font-size: 1.25rem;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    font-size: 1.3rem;
    font-weight: 700;
  }
  textarea,
  input,
  select {
    width: 100%;
    padding: 0.875rem 1rem;
    border: 0;
    border-radius: 16px;
    background: var(--card);
    font-weight: 400;
    resize: none;
  }
  input,
  select {
    min-height: 3.75rem;
  }
  .problem {
    font-size: 1.25rem;
    line-height: 1.4;
  }
  .nowrap {
    white-space: nowrap;
  }
  .switch {
    flex-direction: row;
    align-items: center;
    gap: 1rem;
    min-height: 3.75rem;
    padding: 0 1rem;
    border-radius: 16px;
    background: var(--card);
  }
  .switch input {
    flex: none;
    width: 1.75rem;
    height: 1.75rem;
    min-height: 0;
    margin: 0;
    accent-color: var(--accent);
  }
  .stored {
    gap: 0.5rem;
  }
  .stored li {
    display: block;
    min-height: 0;
    padding: 0.875rem 1rem;
    border-radius: 16px;
    background: var(--card);
    overflow-wrap: anywhere;
  }
  .link {
    align-self: center;
    min-height: 2.75rem;
    padding: 0 1rem;
    background: none;
    color: var(--muted);
    font-size: 1.1rem;
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }
  textarea::placeholder {
    color: var(--muted);
    opacity: 1;
  }
  .small {
    font-size: 1.1rem;
  }
  .choice.small {
    min-height: 4.5rem;
    font-size: 1.3rem;
  }
  .levels {
    gap: 0.5rem;
  }
  .levels li {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    min-height: 0;
    padding: 0.75rem 1rem;
    border-radius: 16px;
    background: var(--card);
    font-size: 1.15rem;
    line-height: 1.3;
  }
  .levels strong {
    font-size: 1.25rem;
  }
  .scale {
    gap: 0.4rem;
  }
  .scale li {
    display: block;
    min-height: 0;
  }
  .level {
    display: grid;
    grid-template-columns: 2.25rem minmax(0, 1fr);
    gap: 0.5rem;
    align-items: baseline;
    width: 100%;
    min-height: 3.5rem;
    padding: 0.6rem 1rem;
    border: 2px solid var(--line);
    border-radius: 14px;
    background: none;
    font-size: 1.1rem;
    line-height: 1.3;
    text-align: left;
  }
  .level strong {
    font-size: 1.3rem;
  }
  .level.inside {
    border-color: var(--accent);
    background: var(--card);
  }
  .grp {
    margin: 0.75rem 0 0;
    font-size: 1.3rem;
    color: var(--muted);
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  .chip {
    min-height: 3.25rem;
    padding: 0.5rem 1rem;
    border: 2px solid var(--line);
    border-radius: 16px;
    background: none;
    font-size: 1.2rem;
    line-height: 1.2;
    text-align: left;
  }
  .chip.small {
    min-height: 2.75rem;
    padding: 0.3rem 0.75rem;
    font-size: 1rem;
  }
  .chip[aria-pressed='true'] {
    border-color: var(--accent);
    background: var(--card);
    font-weight: 700;
  }
  .rate {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 0.75rem 1rem;
    border-radius: 16px;
    background: var(--card);
    font-size: 1.15rem;
    line-height: 1.3;
  }
  .picked {
    gap: 0.4rem;
  }
  .picked li {
    display: block;
    min-height: 0;
    padding: 0.6rem 1rem;
    border-radius: 14px;
    background: var(--card);
    font-size: 1.15rem;
  }
  li.own {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
  }
  /* Der Knopf bleibt sichtbar, auch wenn die Liste lang ist. */
  .bar {
    position: sticky;
    bottom: 0;
    z-index: 1;
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    margin-top: 0.5rem;
    padding: 0.75rem 0 0.25rem;
    background: var(--ground);
  }
  .bar .row .primary {
    flex: 2 1 0;
    min-height: 3.75rem;
    padding: 0 0.5rem;
    font-size: 1.3rem;
  }
  .primary:disabled {
    opacity: 0.4;
    cursor: default;
  }
</style>
