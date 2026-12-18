<script lang="ts">
  import { tick } from 'svelte';
  import { answer, answerComparison, start, type Step } from './lib/flow';
  import { adjust, isVeryHigh, label, LENSES, word, type Answer, type Lens } from './lib/level';
  import { loadMoments, MAX_LENGTH, MOMENTS, saveMoments } from './lib/moments';
  import { callFor, loadPerson, PERSON_MAX_LENGTH, personProblem, savePerson } from './lib/person';
  import { inApp } from './lib/platform';
  import { confirmed, deleteAll, storageReadable } from './lib/storage';
  import { storedItems } from './lib/stored';
  import {
    canSwitchOff, defaultText, duplicateIn, effectiveText, emptyWording, hasWording, isOff, LENS_HELP, LEVEL_HELP, lensesFor,
    loadWording, NUMB_HELP, saveWording, SUGGESTIONS, toggleOff, WORDING_MAX_LENGTH,
  } from './lib/wording';
  import {
    answerReview, cancelReminder, candidate, correct, forget, loadAssessments, record, reviewAvailable, reviewEnabled, setReview, when,
    type Assessment, type Fit,
  } from './lib/review';
  import { handle } from './lib/signals';
  import Tension from './lib/Tension.svelte';

  let moments = $state(loadMoments());
  let person = $state(loadPerson());
  const saved = loadWording();
  let wording = $state(saved);
  /** Die Fragen mit den eingerichteten Texten. */
  const lenses = $derived(lensesFor(wording));
  /** Bearbeitungsstand der Einrichtung und aktuelle Seite: 0 ist die Erklärung, danach ein Blickwinkel pro Seite. */
  let draft = $state(emptyWording());
  let wStep = $state(0);
  let step = $state.raw<Step>(start(saved.off));
  let history = $state.raw<Step[]>([]);
  let view = $state<'flow' | 'setup' | 'wording' | 'data' | 'review'>('flow');
  /** Kennung der gemerkten Einschätzung, solange ihr Ergebnis zu sehen ist. */
  let recorded: number | null = null;
  let wantsReview = $state(reviewEnabled());
  let review = $state.raw<{ of: Assessment; part: 'passt' | 'verraten' | 'danke' } | null>(null);
  let problem = $state('');
  let deleting = $state<'nein' | 'fragen' | 'fertig'>('nein');
  let phoneField = $state<HTMLInputElement>();
  let keepButton = $state<HTMLButtonElement>();
  let heading = $state<HTMLElement>();

  // Screenreader lesen nach jedem Wechsel die neue Überschrift.
  async function focusHeading() {
    await tick();
    heading?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  function go(next: Step) {
    history = [...history, step];
    step = next;
    if (next.kind === 'result') recorded = record(next.range, next.answers);
    focusHeading();
  }
  function back() {
    const previous = history.at(-1);
    if (!previous) return;
    if (recorded !== null) forget(recorded);
    recorded = null;
    history = history.slice(0, -1);
    step = previous;
    focusHeading();
  }
  function restart() {
    recorded = null;
    review = null;
    history = [];
    step = start(wording.off);
    view = 'flow';
    focusHeading();
  }
  function shift(direction: -1 | 1) {
    if (step.kind !== 'result') return;
    step = { ...step, range: adjust(step.range, direction) };
    if (recorded !== null) correct(recorded, step.range);
  }
  function edit() {
    view = 'setup';
    problem = '';
    focusHeading();
  }
  function openWording() {
    draft = loadWording();
    wStep = 0;
    view = 'wording';
    problem = '';
    focusHeading();
  }
  function goWording(page: number) {
    wStep = page;
    problem = '';
    focusHeading();
  }
  function nextWording() {
    // Zwei gleiche Texte in einem Blickwinkel ließen sich nicht mehr unterscheiden.
    const dup = duplicateIn(draft);
    if (dup) {
      wStep = LENSES.indexOf(dup) + 1;
      problem = `Zwei Stufen bei „${dup.name}“ haben denselben Text. Bitte unterscheide sie.`;
      focusHeading();
    } else if (wStep < LENSES.length) goWording(wStep + 1);
    else if (saveWording(draft)) {
      wording = loadWording();
      restart();
    } else problem = 'Speichern hat nicht geklappt. Vielleicht sperrt der Browser den Speicher.';
  }
  function resetWording() {
    if (!saveWording(emptyWording())) {
      problem = 'Zurücksetzen hat nicht geklappt. Vielleicht sperrt der Browser den Speicher.';
      return;
    }
    wording = loadWording();
    restart();
  }
  function suggest(lens: Lens, level: number, text: string) {
    // Der Standardtext wird als leer gespeichert, damit er sich später mit der App mitändern kann.
    draft.texts[lens.id][level] = text === defaultText(lens, level) ? '' : text;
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
    wording = loadWording();
    moments = loadMoments();
    person = loadPerson();
    wantsReview = reviewEnabled();
  }
  function cancelSetup() {
    reload();
    restart();
  }
  function openReview() {
    const of = candidate(loadAssessments());
    restart();
    if (!of) return;
    review = { of, part: 'passt' };
    view = 'review';
  }
  function judge(fit: Fit) {
    if (!review) return;
    answerReview(review.of.at, { fit });
    review = { ...review, part: fit === 'unklar' ? 'danke' : 'verraten' };
    focusHeading();
  }
  function reveal(lens: Assessment['lens']) {
    if (!review) return;
    answerReview(review.of.at, { lens });
    review = { ...review, part: 'danke' };
    focusHeading();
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
      problem = 'Dein Handy erlaubt dieser App keine Mitteilungen. Du kannst das in den Android-Einstellungen ändern. Alles andere ist gespeichert.';
      return;
    }
    if (ok) restart();
    else problem = `Speichern hat nicht geklappt. ${inApp ? 'Starte die App neu und versuch es noch einmal.' : 'Vielleicht sperrt der Browser den Speicher.'}`;
  }
  async function askDelete() {
    deleting = 'fragen';
    problem = '';
    await tick();
    keepButton?.focus();
  }
  async function confirmDelete() {
    if (await confirmed(deleteAll)) {
      void cancelReminder();
      reload();
      deleting = 'fertig';
      focusHeading();
    } else {
      deleting = 'nein';
      problem = `Löschen hat nicht geklappt. ${inApp ? 'Du kannst die Daten dieser App auch in den Android-Einstellungen löschen.' : 'Du kannst die Daten dieser Seite auch im Browser löschen.'}`;
    }
  }
  // Zurück-Geste und Kachel der Android-App
  handle({
    back() {
      if (view === 'data') closeData();
      else if (view === 'setup') cancelSetup();
      else if (view === 'wording') wStep > 0 ? goWording(wStep - 1) : cancelSetup();
      else if (view === 'review') restart();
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
  const pick = (value: Answer) => go(answer(step, value, moments, wording.off));
</script>

<main>
  {#if view === 'data'}
    {#if deleting === 'fertig'}
      <h1 bind:this={heading} tabindex="-1">Alles gelöscht.</h1>
      <p class="muted lead">Auf diesem Gerät ist nichts mehr von dir gespeichert.</p>
      <div class="space"></div>
      <button class="primary" onclick={closeData}>Weiter</button>
    {:else}
      {@const items = storedItems(moments, person, loadAssessments(), wording)}
      <h1 bind:this={heading} tabindex="-1">Deine Daten</h1>
      {#if !storageReadable()}
        <p class="muted lead">Der Speicher lässt sich gerade nicht lesen. Starte die App neu. Hilft das nicht, kannst du die Daten dieser App in den Android-Einstellungen löschen.</p>
      {:else if items.length}
        <p class="muted lead">Das ist auf diesem Gerät gespeichert. Es verlässt das Gerät nicht.</p>
        <ul class="stored">{#each items as item (item)}<li>{item}</li>{/each}</ul>
      {:else}
        <p class="muted lead">Auf diesem Gerät ist nichts von dir gespeichert.</p>
      {/if}
      <div class="space"></div>
      {#if problem}<p class="problem" role="alert">{problem}</p>{/if}
      {#if deleting === 'fragen'}
        <p class="problem" id="delete-question">Wirklich alles löschen? Das lässt sich nicht rückgängig machen.</p>
        <div class="row">
          <button class="quiet" bind:this={keepButton} aria-describedby="delete-question" onclick={() => (deleting = 'nein')}>Behalten</button>
          <button class="quiet" onclick={confirmDelete}>Ja, löschen</button>
        </div>
      {:else if items.length}
        <button class="quiet" onclick={askDelete}>Alles löschen</button>
      {/if}
      <button class="quiet" onclick={closeData}>Zurück</button>
    {/if}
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
      {#each LENSES.filter((l) => !isOff(wording, l.id)) as l (l.id)}<button class="choice" onclick={() => reveal(l.id)}>{l.name}</button>{/each}
      <button class="quiet" onclick={() => reveal('unklar')}>Weiß nicht</button>
    {:else}
      <h1 bind:this={heading} tabindex="-1">Danke, das war alles.</h1>
      <div class="space"></div>
      <button class="quiet" onclick={restart}>Neu einschätzen</button>
    {/if}
  {:else if view === 'wording'}
    {#if wStep === 0}
      <h1 bind:this={heading} tabindex="-1">Deine Worte für die Stufen</h1>
      <p class="muted">Die App stellt vier kurze Fragen. Zu jeder gibt es vier Antworten, von ruhig bis sehr hoch. Hier legst du fest, mit welchen Worten du sie siehst. So passen sie zu dir und nicht zu einem Fragebogen.</p>
      <ul class="levels">
        {#each LEVEL_HELP as h (h.title)}<li><strong>{h.title}</strong><span>{h.short}</span></li>{/each}
      </ul>
      <p class="muted">Du musst nichts ausfüllen. Was leer bleibt, zeigt die App mit ihren Standardworten. Am besten nimmst du dir dafür einen ruhigen Moment.</p>
      <div class="space"></div>
      {#if problem}<p class="problem" role="alert">{problem}</p>{/if}
      <button class="primary" onclick={() => goWording(1)}>Los geht’s</button>
      {#if hasWording(loadWording())}<button class="quiet" onclick={resetWording}>Standardworte wiederherstellen</button>{/if}
      <button class="quiet" onclick={cancelSetup}>Später</button>
    {:else}
      {@const lens = LENSES[wStep - 1]!}
      {@const help = LENS_HELP[lens.id]}
      <div class="progress">
        <span>{wStep} von {LENSES.length}</span>
        <span class="bars" aria-hidden="true">{#each LENSES as l, i (l.id)}<i class:on={i < wStep}></i>{/each}</span>
      </div>
      <h1 bind:this={heading} tabindex="-1">{help.title}</h1>
      <p class="muted">{help.purpose}</p>
      {#each LEVEL_HELP as level, i (level.title)}
        {@const current = effectiveText(draft, lens, i)}
        <section class="level">
          <h2>{level.title}</h2>
          <p class="muted small">{level.hint}</p>
          {#if lens.id === 'koerper' && i === 3}<p class="muted small">{NUMB_HELP}</p>{/if}
          <div class="chips" role="group" aria-label={`Vorschläge für ${level.title}`}>
            {#each SUGGESTIONS[lens.id][i]! as text (text)}
              <button class="chip" aria-pressed={current === text} onclick={() => suggest(lens, i, text)}>{text}</button>
            {/each}
          </div>
          <label>
            Oder eigene Worte
            <input
              type="text" autocomplete="off" maxlength={WORDING_MAX_LENGTH}
              placeholder={defaultText(lens, i)} bind:value={draft.texts[lens.id][i]}
            />
          </label>
        </section>
      {/each}
      <label class="switch">
        <input
          type="checkbox" checked={isOff(draft, lens.id)} disabled={!canSwitchOff(draft, lens.id)}
          onchange={() => (draft.off = toggleOff(draft, lens.id))}
        />
        Diesen Blickwinkel nicht verwenden
      </label>
      <p class="muted small">Mindestens zwei Blickwinkel bleiben an. Ein abgeschalteter zählt wie „Weiß nicht“.</p>
      <div class="space"></div>
      {#if problem}<p class="problem" role="alert">{problem}</p>{/if}
      <button class="primary" onclick={nextWording}>{wStep === LENSES.length ? 'Fertig und speichern' : 'Weiter'}</button>
      <div class="row">
        <button class="quiet" onclick={() => goWording(wStep - 1)}>Zurück</button>
        <button class="quiet" onclick={cancelSetup}>Abbrechen</button>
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
        type="tel" autocomplete="off" maxlength={PERSON_MAX_LENGTH}
        bind:this={phoneField} bind:value={person.phone}
        aria-invalid={problem !== '' && personProblem(person) !== null}
      />
    </label>
    {#if reviewAvailable()}
      <h2>Am nächsten Tag zurückschauen?</h2>
      <label class="switch">
        <input type="checkbox" bind:checked={wantsReview} />
        Rückblick per Mitteilung
      </label>
      <p class="muted">Zwei kurze Fragen, ob das Level gepasst hat. Dafür merkt sich die App deine Einschätzungen. Nach sehr hoher Anspannung fragt sie nicht.</p>
    {/if}
    <p class="muted">Alles bleibt auf diesem Gerät.</p>

    <div class="space"></div>
    {#if problem}<p class="problem" role="alert">{problem}</p>{/if}
    <button class="primary" onclick={save}>Speichern</button>
    <button class="quiet" onclick={cancelSetup}>Abbrechen</button>

  {:else if step.kind === 'question'}
    {@const index = step.answers.length}
    {@const lens = lenses[index]!}
    <div class="progress">
      <span>{lens.name}</span>
      <span class="bars" aria-hidden="true">{#each lenses as l, i (l.id)}{#if !isOff(wording, l.id)}<i class:on={i <= index}></i>{/if}{/each}</span>
    </div>
    <h1 bind:this={heading} tabindex="-1">{lens.question}</h1>
    <div class="space"></div>
    <div class="options">
      {#each lens.options as o (o.value)}
        <button class="option" onclick={() => pick(o.value)}>
          <Tension level={o.value} numb={o.numb} />
          <span>{o.text}</span>
        </button>
      {/each}
    </div>
    <div class="row">
      {#if history.length}<button class="quiet" onclick={back}>Zurück</button>{/if}
      <button class="quiet" onclick={() => pick(null)}>Weiß nicht</button>
    </div>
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
    <h1 class="plain muted" bind:this={heading} tabindex="-1">Deine Anspannung</h1>
    <div aria-live="polite">
      <p class="number">{label(step.range)}</p>
      <p class="word">{word(step.range)}</p>
    </div>
    <p class="muted note">{veryHigh ? 'Mehr musst du gerade nicht herausfinden.' : step.note}</p>
    {#if !veryHigh}
      <ul>
        {#each step.answers as a, i (i)}
          {#if a !== null}
            {@const o = lenses[i]!.options.find((x) => x.value === a)}
            <li>
              <span>{lenses[i]!.name}<span class="hidden">: {o?.text}</span></span>
              <Tension level={a} numb={o?.numb} />
            </li>
          {/if}
        {/each}
      </ul>
    {/if}
    <div class="space"></div>
    {#if call}<a class="primary" href={call.href}>{call.label}</a>{/if}
    {#if !veryHigh}
      <div class="row">
        <button class="quiet big" onclick={() => shift(-1)}>Eher weniger</button>
        <button class="quiet big" onclick={() => shift(1)}>Eher mehr</button>
      </div>
    {/if}
    <div class="row">
      <button class="quiet" onclick={back}>Zurück</button>
      <button class="quiet" onclick={restart}>Neu einschätzen</button>
    </div>
    {#if step.range.high <= 3}
      <div class="row">
        <button class="quiet" onclick={edit}>Einrichten</button>
        <button class="quiet" onclick={openWording}>Eigene Worte</button>
      </div>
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
  h1 { font-size: 2.1rem; line-height: 1.2; text-wrap: balance; overflow-wrap: anywhere; }
  h1.moment { font-size: 2.5rem; }
  h1.plain { font-size: 1.35rem; font-weight: 400; }
  .muted { color: var(--muted); font-size: 1.25rem; line-height: 1.4; }
  .lead { font-size: 1.4rem; }
  .space { flex: 1; }
  .progress { display: flex; align-items: center; gap: 1.25rem; font-size: 1.35rem; color: var(--muted); }
  .bars { display: flex; flex: 1; gap: 6px; }
  .bars i { flex: 1; height: 6px; border-radius: 3px; background: var(--line); }
  .bars i.on { background: var(--accent); }
  .options { display: flex; flex-direction: column; gap: 0.75rem; }
  .option {
    display: flex; flex-direction: column; justify-content: space-between; gap: 2px;
    min-height: 6.6rem; padding: 0.875rem 1.25rem;
    border-radius: 20px; background: var(--card);
    font-size: 1.5rem; font-weight: 700; line-height: 1.2; text-align: left;
  }
  .choice { min-height: 5.75rem; border-radius: 20px; background: var(--card); font-size: 1.6rem; font-weight: 700; }
  h2 { margin: 1.5rem 0 0; font-size: 1.6rem; line-height: 1.2; }
  a.primary { display: flex; align-items: center; justify-content: center; padding: 0.75rem 1rem; text-align: center; text-decoration: none; overflow-wrap: anywhere; }
  .primary { min-height: 4.5rem; border-radius: 20px; background: var(--accent); color: var(--ground); font-size: 1.5rem; font-weight: 700; }
  .row { display: flex; gap: 0.75rem; }
  .quiet { flex: 1 1 0; min-height: 3.75rem; padding: 0.4rem 0.6rem; border: 2px solid var(--line); border-radius: 18px; background: none; font-size: 1.2rem; line-height: 1.15; }
  main > .quiet { flex: none; }
  .quiet.big { min-height: 4.25rem; font-size: 1.35rem; }
  .number { font-size: 7.75rem; font-weight: 700; line-height: 1; letter-spacing: -0.03em; }
  .word { font-size: 1.7rem; font-weight: 700; }
  .note { min-height: 2.8em; }
  ul { display: flex; flex-direction: column; gap: 0.25rem; margin: 0; padding: 0; list-style: none; }
  li { display: grid; grid-template-columns: 6.5rem minmax(0, 1fr); gap: 0.75rem; align-items: center; min-height: 2.5rem; font-size: 1.25rem; }
  label { display: flex; flex-direction: column; gap: 0.5rem; font-size: 1.3rem; font-weight: 700; }
  textarea, input { width: 100%; padding: 0.875rem 1rem; border: 0; border-radius: 16px; background: var(--card); font-weight: 400; resize: none; }
  input { min-height: 3.75rem; }
  .problem { font-size: 1.25rem; line-height: 1.4; }
  .nowrap { white-space: nowrap; }
  .switch { flex-direction: row; align-items: center; gap: 1rem; min-height: 3.75rem; padding: 0 1rem; border-radius: 16px; background: var(--card); }
  .switch input { flex: none; width: 1.75rem; height: 1.75rem; min-height: 0; margin: 0; accent-color: var(--accent); }
  .stored { gap: 0.5rem; }
  .stored li { display: block; min-height: 0; padding: 0.875rem 1rem; border-radius: 16px; background: var(--card); overflow-wrap: anywhere; }
  .link { align-self: center; min-height: 2.75rem; padding: 0 1rem; background: none; color: var(--muted); font-size: 1.1rem; text-decoration: underline; text-underline-offset: 0.2em; }
  textarea::placeholder { color: var(--muted); opacity: 1; }
  /* Kleine Handys: alle Antworten ohne Scrollen. */
  @media (max-height: 760px) {
    main { gap: 0.75rem; padding-block: max(1.25rem, env(safe-area-inset-top) + 0.5rem) max(1rem, env(safe-area-inset-bottom) + 0.5rem); }
    .options { gap: 0.5rem; }
    .option { min-height: 5rem; padding-block: 0.6rem; }
    .option :global(svg) { height: 26px; }
  }
  .small { font-size: 1.1rem; }
  .levels { gap: 0.5rem; }
  .levels li { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; min-height: 0; padding: 0.75rem 1rem; border-radius: 16px; background: var(--card); font-size: 1.15rem; line-height: 1.3; }
  .levels strong { font-size: 1.25rem; }
  .level { display: flex; flex-direction: column; gap: 0.75rem; padding: 1rem; border-radius: 20px; background: var(--card); }
  .level h2 { margin: 0; font-size: 1.35rem; }
  .level input { background: var(--ground); }
  .chips { display: flex; flex-wrap: wrap; gap: 0.5rem; }
  .chip { min-height: 3rem; padding: 0.4rem 0.9rem; border: 2px solid var(--line); border-radius: 16px; background: none; font-size: 1.1rem; line-height: 1.2; text-align: left; }
  .chip[aria-pressed='true'] { border-color: var(--accent); background: var(--ground); font-weight: 700; }
  .switch input:disabled { opacity: 0.5; }
  .hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
