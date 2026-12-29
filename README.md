# Study Companion

A study site with a course picker as its front page. Its courses so far are Japanese, LEN
(electrical networks), ProPa (programming paradigms), NuMa (numerical mathematics), GKI
(foundations of AI) and Robotics I, see below. Japanese is a visual grammar course: colour-coded sentence blocks, particles, verb conjugation,
adjectives, verb patterns and a Practice tab — plus a 50-lesson course with practice
sentences, a 5-question check (worth up to three stars) for every grammar point and a test for
every lesson. After Minna no Nihongo's 50 lessons come extra lessons from the university course
*Japanisch: Vertiefung und Praxis* (51–53 for week 1, with their own big test, and 54 on the connectors そうしたら, すると and
それなら, which has no big test yet), listed in
`LESSON_BOOKS` at the end of `public/js/lessons.js`. The Listen tab doesn't spot their grammar yet.
Right answers earn XP towards levels and a daily streak. Learners can also write
three sentences of their own with each grammar point for extra XP; the site checks the basics
(Japanese, not copied, the pattern spotted where it can tell) and builds a prompt to get them
corrected by any chatbot. Pasting the chatbot's answer back redraws it with the site's colour
blocks, and every sentence it marks wrong goes to a "Your mistakes" list on the lesson page,
next to its correction, and comes back as a question until it's answered right twice. The
**Mistakes** tab shows those lists from every lesson together and can practise them across lessons. The daily
roulettes, on the Home and Practice tabs, test what you've already finished (a star on a point's
check, or its lesson's test passed): Review (one random point), Lesson (one random lesson's full
test), Mixed (questions from many points), Weak spot (your uncorrected mistakes, or your
lowest-starred point), Build (five block sentences), Forms (verb forms and patterns) and Retest (the
lessons you scored low on in a big test). Each pays a
bonus on its first clear of the day and can be run again for normal XP, and the date flags one of
them for extra XP. It's the same card on both tabs, so a run under way carries on from one to the other.

Spaced review brings each finished grammar point back after 1, 3, 7, 21 and then every 60 days, in
a "Due today" card on the Home tab, beside your current lesson and above the roulettes, with two mixed questions per point. All right moves a point
up a step, one wrong moves it down a step, and none right starts it over. A day's review stops at 10
points, most overdue first; **Study more** carries on 5 points at a time past that, and when nothing
is due you can review the next ones early, which doesn't push their dates back unless you slip.
Missed days lose nothing, and doing a due point's 5-question check counts as its review.

**Your progress** on the Home tab shows a member their own numbers: XP this week, days studied,
their longest streak, test average, mistakes fixed and sentences written, a chart of XP per day for
the last 30 days, their stars across every grammar point, and up to three points with one or two
stars, one click from their check. The daily XP history keeps a year and only starts counting
once this feature is running. It is saved with the account like other progress, and isn't shown on
the admin page.

Every lesson also has a sentence builder: read the English and tap or drag the shuffled colour
blocks into Japanese order. Sentences that can be reordered accept any natural order, and say which one is the
most usual. The sentences live in `public/js/builds.js`, where `~` marks the blocks that can swap. In its
**Free text · AI** mode you type the Japanese instead, one sentence under the other. The site's own
wordings, in kanji or kana, are right straight away. Anything else waits, and when you've finished
(or choose to check sooner) all of those go to your own chatbot in one copied prompt. Pasting its
answer back scores them and saves any corrections to "Your mistakes". The site itself sends nothing
to an AI service. Free text has hints, one at a time: the grammar to use, the words you'll need, and
the colour order of the blocks, which the block mode can show too. Block mode can also hide the
colours, for when they give too much away.

The **Practice** tab brings it together, with four parts to pick from:

- **Roulettes:** the daily board above.
- **Write:** sentences of your own, in rounds of 3, 5 or 8, guided by one of: a direct translation,
  a pattern to use, a general theme, a word bank, a situation, a question in Japanese to answer, a
  sentence to finish, two patterns at once, or a mix of them all. Each task has hints, and **Give me
  another** swaps a task you don't like. A lesson, all lessons up to it or one grammar point decides
  what comes up, and tasks stay within what you've reached. The site marks the translations it
  knows and warns about what it can notice (a required word it can't spot, a sentence copied from
  the lesson). Everything else goes to your own chatbot in one prompt, as in free text, with each
  sentence's task, and corrections are saved under the grammar point the task exercises. Your last
  30 sentences are kept in this browser. The tasks live in `public/js/write-prompts.js`.
- **Build:** the sentence builder, for one lesson, all lessons up to it or a single grammar point.
- **Quick quiz:** non-stop questions on particles, verb forms, adjectives and patterns, or all of
  them mixed, each with an optional focus (just に, just the て-form…). Right answers earn XP, and
  the number keys 1–4 answer.

The **Listen** tab lists real YouTube videos and podcast episodes by how much of their grammar you've studied. Pick the
lesson you've reached (it starts at the furthest one you've got a star in) and each one shows the
share of its sentences that use grammar up to there, the lesson it's comfortable from (90% of its
sentences), and which grammar points it uses, split into studied and not reached yet. Each point
opens its lesson, and its times jump the player to where it's used. Grammar is spotted by rules in
`tools/videos/grammar_rules.py`, reading the captions people wrote for the video, so a few points
may be missed or wrong. 7 of the 186 points can't be told apart from others this way, and vocabulary
isn't counted. **To add videos, podcasts or songs, follow the step-by-step guide in
[`tools/videos/README.md`](tools/videos/README.md).** In short, to refresh the list (needs Python):

```
cd tools/videos
pip install -r requirements.txt
python analyse.py --test
python analyse.py --gather
python analyse.py --podcasts
python analyse.py --build
python analyse.py --transcripts
```

Every video and episode has a **transcript** beside the player, timed like a song's lyrics: the line
being said lights up as it plays, the box follows along, pressing a line jumps to it, and **Sooner**
and **Later** correct the timing on this device, as they do for lyrics. Each comes
from where it already exists online, and none is made by the site. A podcast episode's is the
transcript its own feed links to, which the member's browser loads from the podcast's host (Spotify's
CDN for all of the current shows), so `videos-data.js` holds only its address. Those are machine-made
and some words are misheard. A video's is the captions its makers wrote on YouTube. A browser can't
read those from another site, so `python analyse.py --transcripts` saves them in `data/transcripts/`,
one file per video, and the server hands them only to members at `/transcripts/<video id>.json`.
`data/` isn't committed, so copy `data/transcripts/` to the server's `data/` folder after running it.
It uses the captions `--gather` already saved in `.cache` and downloads only the missing ones, so it
works on a fresh checkout too. Until a video's file is there, its page offers to show YouTube's own
captions on the video instead. `--transcripts --links-only` refreshes just the podcast addresses.

Its **Music** filter lists songs, measured the same way from their lyrics. A song's page shows the lyrics
beside the video: the current line lights up as it plays, pressing a line jumps to it, and **Sooner** and
**Later** correct the timing on this device if the video runs differently from the record. Lyrics
aren't stored on the site or in this repository. The member's browser fetches them from
[LRCLIB](https://lrclib.net), a free database its users write, when a song is opened, so opening one
contacts LRCLIB as well as YouTube. They have no furigana or translation. To change the songs, edit
`tools/videos/songs.json` (a new line needs only `artist` and `title`, and `yt` or `lrc` pin a video or
LRCLIB entry when the search picks the wrong one), then run `python analyse.py --songs`, which writes
`public/js/songs-data.js`.

Any member can like or dislike a video or episode. Everyone sees the totals, and nobody sees who voted:
the site only sends a member the totals and their own vote, and `data/votes.json` holds salted hashes
in place of names. Stopping double votes means the server's owner could still work out a vote by
testing each member's id against the file. Removing a member removes their votes. Bookmarks and
favourite channels are private to each account and saved with its progress. The tab can list just
those, and **Remove** deletes them along with the rest of the account's progress.

Captions and transcripts stay in `tools/videos/.cache` and `data/transcripts/`, neither of which is
committed, and `public/` stores only grammar points, counts, times and podcast transcript addresses. The video player is YouTube's own embed, from
`youtube-nocookie.com`, so opening a video contacts YouTube, and the list's thumbnails load from
`i.ytimg.com`. Podcast episodes play from the podcast's own host. Only shows whose feeds link to a
transcript can be included, and those transcripts are machine-made, so an episode's grammar list is
less reliable than a video's, and the page says so.

Every few lessons there's a **big test** on everything since the last one, spread evenly across
those lessons, 5 questions per lesson: 1–5, 6–10, 11–16, 17–20 and 21–25 in Book I, then every five
lessons in Book II. Each book ends with a 50-question final. They're all open from the start and take
80% to pass. Passing one finishes every lesson it covers, so anyone who already knows the grammar can
skip ahead, and the result shows the score lesson by lesson. The blocks are listed in
`public/js/lesson-big.js`.

The last questions of each test are written: 3 to 5 on a big test and 10 on a final. They're answered
with the colour blocks or by typing. A typed wording the site doesn't know goes to your own chatbot in
one prompt at the end, before the score is counted. **Exam mode** hides right and wrong until the
end. It starts on for the finals and off for the big tests. A test in progress is saved in the browser,
so a reload carries on where it was. Grammar points missed in a big test come back in the next day's
review, a step lower, and lessons scored under 80% unlock the **Retest** roulette until they score
better. Passing a final gives a 修了証 certificate to save or share as an image.

The second course is **LEN** (Lineare Elektrische Netze), in German or English with a switch in the
bar; in English the German term stays beside each English one. Its first chapter, *Grundlagen*
(sections 1.1–1.7: charge, current, potential, resistors, two-terminals, networks, reference arrows,
Kirchhoff's laws, sources), turns every sketch from the lecture notes into a drawing you can play
with, keeps their colours (current red, voltage blue) and ends each section with a short check.
A Formulas & terms tab collects the formulas and a German–English glossary. The text is in
`public/js/len-basics.js`, the drawings in `public/js/len-ch1-widgets.js` and the shared parts in
`public/js/len.js`; later chapters get files of their own and join `LEN_CHAPTERS`.

For the exam, LEN has three more tabs. **Altklausuren** lists the ten old exams (2018–2022) task by
task, like the NuMa and GKI pages: a table of points per topic and exam, the format and rules from the
cover pages, and for each task what its parts ask (in German and English), tagged by topic (locus,
network, AC, Bode, op-amp) and method (star–delta, mesh analysis, …), with a filter for both, a tick
for the tasks you've done, links that open the PDF on the task's page or its solution's, and a button
back to the course section where one exists (`public/js/len-exams.js`). **Übungsaufgaben** makes tasks like the exams'
sub-questions with new numbers each time — mesh and nodal analysis with Cramer's rule, star–delta,
complex power, compensation, resonance and Q, loci, Bode plots, op-amp circuits and theory questions —
checks the answers and shows the worked solution (`public/js/len-gen.js`). **Probeklausur** puts
them together into a timed mock exam in the real exams' order, marked when you hand it in
(`public/js/len-practice.js`).

The exam PDFs are KIT's, so they are **not in git** (`public/len-exams/` is ignored). Copy them onto
the server by hand, named by exam date: `2018-04.pdf` (WS 17/18), `2018-08.pdf` (SS 18),
`2019-04.pdf`, `2019-07.pdf`, `2020-03.pdf`, `2020-07.pdf`, `2021-03.pdf`, `2021-09.pdf`,
`2022-03.pdf` and `2022-09.pdf`. Like the rest of `public/`, only signed-in members can open them.

The third course is **ProPa** (Programmierparadigmen), in English like the lecture material, built
for going over both parts of the lecture again. **Lean** (functional programming): Basics
(expressions, data types, pattern matching, recursion), Functions as values (higher-order functions,
folds, the λ-calculus, interpreters), Scaling up (accumulators, property-based testing, type classes,
encapsulation) and Effects (IO, monads, transformers, concurrency). **Reussner**: Parallel basics
(memory models, Flynn, parallel sum and odd-even sort, Amdahl), C and MPI (pointers, reading
declarations, send/receive and its deadlocks, collective operations, MapReduce), Java threads (races
and synchronized, wait/notify and deadlocks, happens-before and volatile, atomics, executors, futures,
streams, actors) and Design by Contract (contracts and Hoare triples, JML, Liskov, checking).

Each section starts with the idea in short, shows the lecture's code (Lean, C, Java or JML, each
coloured), has drawings that run it step by step — a λ-calculus reducer, an interpreter with dynamic
or lexical scoping, a small plausible, a C declaration decoder, an MPI send/receive simulator that
finds deadlocks, threads you interleave by hand, a stack that checks its JML contract — then the
traps, and a check. A Cheat sheet tab has the syntax, running times and terms, and **Practice**
makes exam-style tasks with new values each time, by part or mixed. The shared parts are in
`public/js/propa.js`; Lean's chapters in `propa-lean1.js` … `propa-lean4.js`; Reussner's in
`propa-par.js` (chapters 5–6), `propa-java.js` (7) and `propa-dbc.js` (8); the tasks in
`propa-practice.js` and `propa-practice2.js`.

ProPa's **Old exams** tab lists the exams from WS 23/24 to SS 26 task by task, each summarised and
tagged by topic, with a grid of points per topic, done ticks, links that open the PDF on the task's
page in the exam and in the solutions, and buttons to the matching section and practice tasks
(`public/js/propa-exams.js`, which also adds the exam-style quick drills: MPI trace tables,
multiple-choice facts and Amdahl from measured times).

Practice has two modes. **Exam tasks** are whole tasks like the old exams', one at a time: 32 of
them across the exams' ten topics (three or four per topic, each modelled on a named old exam task
and linking to it), with several sub-questions and new values each time. Values and choices are
checked by the page; code and explanations you write yourself, then mark against the model
solution by ticking its rubric, like the exam's marking scheme (`public/js/propa-tasks.js`).
**Quick drills** are the one-question tasks from before. The **Mock exam** tab puts one exam task
per topic together in the real exams' order — seven Lean, then MPI, Java and Design by Contract,
about 120 points — timed at a minute a point, marked when you hand it in, with the total updating
as you tick the rubrics; the whole exam, only Lean, only Reussner or any topics you pick
(`public/js/propa-mock.js`). Since WS 25/26 the whole exam applies; of the
older ones only the Reussner tasks are listed. The PDFs are KIT's, so they are **not in git**
(`public/propa-exams/` is ignored): copy them onto the server by hand as `2324-ws.pdf`,
`2324-ws-solutions.pdf`, … for `2324-ws`, `2424-ss`, `2425-ws`, `2525-ss`, `2526-ws` and `2626-ss`.

The fourth course is **NuMa** (Numerische Mathematik für die Fachrichtungen Informatik und
Ingenieurwesen, SS 26), in German like the lecture, built from the Skript, the 14 lectures, the
exercise sheets and the old exams. Its seven chapters follow the Skript's numbering: floating point,
condition and stability; LR, Cholesky and QR decompositions, the condition of linear systems, least
squares and the SVD; Newton's method; polynomial, Chebyshev and spline interpolation; quadrature
(order, Gauß, error, summed rules); eigenvalues (power method, spectral bisection, QR algorithm);
and iterative methods (Jacobi, Gauß-Seidel, cg). Each section has the idea in short, the formulas,
drawings that run the method step by step — a small floating-point system, Archimedes' π in double
precision, the LR scheme with column pivoting on exact fractions, Householder reflections, Newton in
1D and 2D, Runge and the Lebesgue function, divided differences, splines with three boundary
conditions, a rule's order from its nodes, the QR algorithm on the lecture's 6 × 6 matrix, cg against
steepest descent — then the traps and a check (`numaChecks`). Formulas are TeX in `$…$`, typeset by
KaTeX 0.16.11 (MIT), which is self-hosted in `public/vendor/katex/` like the fonts, so the site still
makes no outside requests; every NuMa panel is typeset again whenever its content changes. A **Formelsammlung** tab collects
formulas, operation counts and terms. The shared parts are in `public/js/numa.js` (formulas,
matrices, exact fractions, small matrix routines); the chapters in `numa-k1-3.js`, `numa-k4-5.js`
and `numa-k6-7.js`.

NuMa's **Altklausuren** tab lists the eleven exams from SS 17 to SS 26 task by task, summarised and
tagged by topic (short-task blocks split by topic), with a points-per-topic grid, done ticks
(`numaExamDone`), the exam's marking rules in short, and links into the PDFs (`public/js/numa-exams.js`).
**Übungsaufgaben** has 31 exam-style tasks with new numbers each time — LR with pivoting, Cholesky,
Householder vectors, Hessenberg form, norms, least squares, Newton steps, divided differences,
spline parameters, quadrature weights and order, power iteration, Jacobi/Gauß-Seidel, a cg step and
fill-in texts — each modelled on an old exam task (`public/js/numa-tasks.js`, `numaTaskSolved`).
Numbers are checked within rounding, also as fractions or lists separated by `;`; proofs are marked
against a model answer by ticking a rubric. The **Probeklausur** puts six of them together like a real
exam (LR and quadrature always), timed per point, marked on hand-in (`public/js/numa-mock.js`,
`numaMock`). The PDFs are KIT's and **not in git** (`public/numa-exams/` is ignored): copy them onto
the server as `<id>.pdf` and `<id>-loesung.pdf` for `17-ss`, `1718-ws`, `19-ss` (no solution),
`1920-ws`, `20-ss`, `2021-ws`, `22-ss`, `2223-ws`, `24-ss`, `2425-ws` and `26-ss` (only
`26-ss-loesung.pdf`, which contains the tasks).

The fifth course is **GKI** (Grundlagen der Künstlichen Intelligenz, WS 26/27, Schäfer and Neumann),
in German like the lecture. Like LEN it is **still running**: it has a chapter for each lecture so far
— VL 1 *Einführung* (successes and risks, the EU AI Act, history, KI ⊃ ML ⊃ DL, agents, modelling,
learning and reasoning), VL 2 *Lineare Modelle* (the data matrix, the normal equation, R² and
Anscombe, basis functions and overfitting, ridge, probabilities and Bayes, Monte Carlo and the
Gaussian, maximum likelihood), VL 3 *Klassifikation* (confusion matrix, ROC and prevalence,
linear classifiers and feature maps, logistic regression and cross-entropy, gradient descent and
mini-batches, softmax), VL 4 *Neuronale Netze I* (from neuron to MLP, activations, the forward pass
by hand, XOR and depth, the chain rule on a graph), VL 5 *Neuronale Netze II* (backpropagation, a whole
learning step, optimisers, training), VL 6 *Generalisierung* (bias and variance, model selection,
regularisation, ensembles, double descent), VL 7 *PCA, Autoencoder, k-Means*, VL 8 *GMM, EM und VAE*
(densities, mixtures, EM, the ELBO, the VAE) and VL 9 *CNNs* (convolutions, sizes and parameters,
residual nets and transfer, detection and segmentation) — 50 sections with drawings you can play with (points you drag under a
least-squares line, a train/validation curve over the polynomial degree, a probability table as an
area that you condition by clicking, a threshold moving through a confusion matrix, logistic
regression learning step by step), the slides' self-test questions with answers, traps and a check
(`gkiChecks`). Exercise sheet 2 is worked through where it belongs. `GKI_VL_DONE` in
`public/js/gki.js` says how many lectures have been given; topics of later lectures are shown pale
with "kommt in VL n". The shared parts are in `public/js/gki.js`, the chapters in `gki-k1.js` …
`gki-k9.js`; later chapters get files of their own, a tab and a panel in `index.html`, and join
`GKI_CHAPTERS`. Formulas are KaTeX like NuMa's.

GKI's **Altklausuren** tab lists the eight exams from WS 22/23 to SS 26 task by task, summarised and
tagged by topic (the "Allgemeine Fragen" split by topic), with a points-per-topic grid, done ticks
(`gkiExamDone`), a switch for only what has been taught, and links into the PDFs
(`public/js/gki-exams.js`). **Übungsaufgaben** has 40 exam-style tasks with new numbers each time,
for the whole lecture, not just the lectures so far: the normal equation, R², Bayes with two sensors, MLE,
confusion-matrix metrics, prevalence, ROC/AUC, a logistic-regression gradient step, softmax, gradient
descent on a parabola, mini-batches, code-reading tasks in NumPy (new in the exam from WS 26/27), MLP
parameters, a forward pass, backpropagation, ensembles, PCA, k-means, an EM step, CNN sizes and a
convolution by hand, RNN parameters, Q-learning, value iteration, discounting, Bayes nets, HMM
filtering, A*, BFS/DFS, search concepts, logic and mixed "Allgemeine Fragen"
(`public/js/gki-tasks.js`, `gkiTaskSolved`). It reuses NuMa's task format and marking; answers can be
fractions, lists separated by `;` or letter sequences like `S A C G`, and since the exam allows no
calculator, tasks that need σ, e or ln give them as a hint. The **Probeklausur** builds an exam like
those since SS 24 — "Allgemeine Fragen", search, RL and three more topics, about 75 points at 1.2
minutes a point — or one on only what has been taught (`public/js/gki-mock.js`, `gkiMock`). The PDFs
are KIT's and **not in git** (`public/gki-exams/` is ignored): copy them onto the server as
`2223-ws.pdf`, `23-ss.pdf`, `2324-ws.pdf`, `2324-ws-loesung.pdf`, `24-ss.pdf`, `2425-ws.pdf`,
`2425-ws-en.pdf`, `25-ss.pdf`, `2526-ws.pdf` and `26-ss.pdf` (`tools/upload-exams.ps1 -GkiFolder`
renames the downloaded `GKI_*.pdf` files).

The sixth course is **Robotics I** (Introduction to Robotics, WS 26/27, Asfour), in English like the
lecture and the exam. It is **still running** too: one chapter per slide set so far — 0 *Introduction*
(terms and definitions, history and the four generations, industrial, service and personal robots),
1 *Mathematical Foundations* (pose and DoF, 2-D and 3-D rotations, local vs global axes, Euler and
roll–pitch–yaw angles and gimbal lock, homogeneous transformations, quaternions and SLERP, dual
quaternions), 2 *Kinematics* (configuration and task space, Denavit–Hartenberg, forward kinematics,
the Jacobian for velocities and forces, singularities and manipulability, reachability maps and
geometric models), 3 *Inverse Kinematics* (the four cases of the 2-DoF arm, the geometric and the
algebraic method, gradient descent, the pseudoinverse, damped least squares and the SVD),
4 *Dynamics* (the equation of motion, generalized coordinates, Lagrange, the recursive Newton–Euler
algorithm), 5 *Control* (the closed loop, Laplace, transfer elements, the DC motor, PID, damping and
poles, hybrid and impedance control), 6 *Motion Planning* (trajectories, configuration space, graphs,
A*, potential fields, PRM, RRT, RRT*, constraints and narrow passages) and 7 *Grasping* (friction
cones, wrenches, force and form closure, the ε quality, grasp planning, the medial axis, taxonomies) —
53 sections with drawings to play with (a frame turned about local or global axes, the four DH steps, a manipulability
ellipse collapsing at a singularity, numerical IK walking across the slides' error map, a PD-controlled joint
with its poles, planners that really run on a small map, planar grasps tested for closure), traps and a
check (`robChecks`). **Home** has the semester plan from the "Lecture Content" slide: the slides give no
dates for single lectures, so that column stays empty until one is announced, and each row shows the
old-exam topics that belong to it. `ROB_CH_DONE` in `public/js/rob.js` is the last chapter given; a new
chapter gets its number in `ROB_PLAN`, a file `rob-k8.js` …, a tab and a panel in `index.html` and its
tab in `courses.js`. The **Old exams** tab lists all 23 exams (the WS 15/16 test exam and WS 15/16 to
SS 26) task by task, summarised in English, tagged by topic, with a points-per-topic grid, done ticks
(`robExamDone`) and links to the page of each task in the exam and the sample solution
(`public/js/rob-exams.js`), each with a "Practise" button. **Practice** has 37 exam-style task kinds
for every exam topic (rotations, quaternions, DH, Jacobian, manipulability, IK, Lagrange dynamics,
control, RRT/RRT*/A*/potential fields, wrenches and friction, camera model, filters, RANSAC, PbD, STRIPS),
each modelled on a real exam task but with new numbers and wording every time, so the real tasks stay
unseen; numbers and choices are checked by the page, explanations marked against a model answer
(`public/js/rob-tasks.js`, `robTaskSolved`). The **Mock exam** builds six tasks of about 10 points like
the exams since WS 24/25 (about 60 points, 2 minutes a point), or one on the chapters so far only
(`public/js/rob-practice.js`, `robMock`). The PDFs are KIT's and **not in git** (`public/rob-exams/` is ignored): they
keep their downloaded names (`E22_SS_2026_Exam.pdf`, `…_Sample-Solution.pdf`, `…_Answer-Sheet.pdf`);
`tools/upload-exams.ps1 -RobFolder "<Previous Exams folder>"` copies them in.

The **Study plan** has its own page (`#plan`), opened from a card beside the courses that sums up
today: the load, how many sections each course wants and which are behind. The page has three parts.
**Today** shows a card per course with the sections to do today by name (each opens its section and
is ticked once its check is passed), the pace and how far it's behind. **Week by week** lists the plan
from 16 Nov 2026 to the last exam on 31 Mar 2027, this week marked: running lectures (GKI, Robotics I,
LEN) at the lecture's pace, the finished courses front-loaded (NuMa first, ProPa from 28 Dec), and
from 15 Feb the days up to each exam. **Where the courses overlap** lists the topics two courses
share (least squares and the pseudoinverse, ridge and damped least squares, the SVD, Newton and
numerical IK, A* …), which the plan puts in the same week.

Today's share comes from what isn't passed yet and the days left: a finished course has until the end
of its last planned week (or, once that has passed, until its exam's run-up starts), a running course
until the end of this week (without the sections of a lecture week still to come), and in the run-up until the day before the exam. So the less time is
left, the more a day. A day has room for two courses and up to three sections of each
(`SP_COURSES_A_DAY` and `SP_SECTIONS_A_COURSE`): each morning the two courses that need the most a
day to make their deadline get it, and the rest are listed under "Not today". Doing a course lowers
its need and waiting raises it, so the courses take turns. The share is fixed in the morning, so
passing a section ticks it off rather than bringing up another. The Exam prep card on the picker shows the same pace. The weeks are
`STUDY_PLAN` and the overlaps `SP_OVERLAPS` in `public/js/study-plan.js`; Robotics' weeks are an
estimate, so move them when its slides come.

The whole site is **private**. Visitors without a login only see a login page. From there they
can pick a username and password and send an access request, which you approve by hand — or
use a single-use invite code you gave them, which lets them in straight away. After that they
can log in on any browser.

## Run it

Needs [Node.js](https://nodejs.org) 18 or newer — no packages to install.

```
npm start
```

- **Site:** http://localhost:5173 — share this address (or your server's) with learners.
- **Admin:** http://127.0.0.1:3004 — open this **on the server itself** to
  approve requests, create invite codes and manage members. It only listens on 127.0.0.1, so
  nobody else can reach it.

Invite codes work once and expire after 14 days. Only a hash of each code is stored, so the
admin page shows a new code just once — copy it before closing the page. **Revoke** locks a
member out on every browser, **Restore** lets them back in, and **Remove** deletes the login and
frees the username. Passwords are stored only as scrypt hashes. New requests are limited to 5
per hour per IP; failed logins and wrong invite codes to 10 per 15 minutes per IP (logins also
per account). IP addresses are only kept in memory for those limits, never saved; requests sent
before the site went private still show theirs.

Without access, the server only sends `gate/login.html` (at `/`) and the files in
`public/fonts/`; everything else in `public/` answers 403. Fonts are self-hosted, so no visitor
data goes to Google. Accounts, invites and sessions are saved in `data/access.json`, which is not
committed — older copies of that file are upgraded automatically.

Lesson progress (test scores, stars, XP and XP per day, best streak, the last lesson opened, the sentences a
member wrote, their corrected mistakes, big test scores and certificates, the daily roulettes, the review
schedule, and their bookmarks and favourite channels in the Listen tab) is saved per
account in `data/progress.json`, so it follows a member to every browser they log in on.
Progress made in a browser before logins existed moves into the first account that logs in
there. **Remove** deletes it along with the login.

**Offline use.** A member can save the whole site on a device (a tablet for a trip) with the
**Offline** card at the end of the course picker's side column: every course, about 10 MB, and the
old exam PDFs too if ticked (about 70 MB more). The copy lives in the browser's cache storage, and
`public/sw.js`, a service worker registered only once someone saves, answers from it when the
server can't be reached. Pages, scripts and styles still come from the network first, so a new
version shows straight away; fonts, KaTeX, icons and PDFs come from the copy. Each visit with a
connection checks `/offline-files.json` (every file in `public/` with its size and last change,
members only) and fetches only what changed. Only files the server sends to members with the
`X-Site-File` header are kept, never the login page. `progress.js` is never saved: offline the
service worker answers it with `SERVER_PROGRESS_OFFLINE`, progress stays in the browser, and the
keys changed are listed in `offlineChanged`; on the next visit with a connection this browser's value
of those keys wins over the server's, so nothing done offline is lost. Logging out removes the copy.
Videos, songs, podcasts, transcripts and likes still need a connection. It needs HTTPS (or
localhost) for the service worker. The site can also be installed as an app
(`public/manifest.webmanifest`, icons in `public/icons/`). On an iPhone or iPad, the Home Screen app
has its own storage apart from Safari's, so log in and save from inside it.

The admin page's **Usage** view shows which features get used: people active per day, and how
often each page and feature was used over the last 7, 30 or 90 days, including the ones nobody
touched. It holds anonymous daily totals only, in `data/usage.json`, kept for 90 days. Nothing
links a member to a feature: the list of who has already been counted today stays in memory, so
restarting the server can count someone twice that day. For the same reason, "people" can't be
added up across days, so the page shows the most people in a single day instead. The site reports
only a feature's name, never what was typed, and sends nothing to a third party. To count a new
feature, add it to `USAGE_GROUPS` in `server.js` and call `track("its.name")` in the page.

**Old exam PDFs on the server.** They are not in git, so `git pull` never brings them. From a
Windows PC that has them in `public/len-exams/`, `public/propa-exams/`, `public/numa-exams/`, `public/gki-exams/` and `public/rob-exams/`, copy
them over SSH (overwrites, never deletes; no restart needed):

```
.\tools\upload-exams.ps1 -Server user@host -RemoteDir /path/to/studycompanion -DryRun
.\tools\upload-exams.ps1 -Server user@host -RemoteDir /path/to/studycompanion
```

`-Courses numa` limits it to one course; `-NumaFolder "<downloaded NuMa course folder>"` first
rebuilds `public/numa-exams/` from the downloaded files under the names the site expects, and
`-GkiFolder "<folder with the GKI_*.pdf files>"` does the same for `public/gki-exams/`;
`-RobFolder "<Robotics I Previous Exams folder>"` copies those PDFs into `public/rob-exams/`.

Settings via environment variables: `PORT` (default 5173), `HOST` (default 0.0.0.0),
`ADMIN_PORT` (default 3004) and `DATA_FILE` (default `data/access.json`).

## Notes

- The lock only works when the site is served by `server.js`. Static hosting such as GitHub
  Pages — or a public copy of this repository — shows the whole site to everyone.
- If you put the site behind HTTPS (a reverse proxy), keep the admin port off the proxy.
