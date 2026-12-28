# Evidence for `greek/fates`

Written by `node tools/evidence/check.ts --index greek/fates` from the evidence files of this folder. Do not edit it: change an evidence file and run the command again.

An overview in three parts: the sources that were harvested; what they have on each topic; and what they have on each story. Under a topic and under a story a passage has one line, in the order of the sources' rank: its name, its address and the opening of what it says, in the Harvester's words. The name is `source#id`: the passage with that id in the file of that source. The whole of what a passage says, its scan pages, its quotes, its note and the forms of its names are in that file, and so is the record of each search.

## Sources

| Rank | Source | File | Harvested | Coverage | Passages | Quotes | Silent on |
|---|---|---|---|---|---|---|---|
| 1 | `hesiod` | [hesiod.yaml](hesiod.yaml) | 2026-12-28 | full | 5 | 10 | `symbols`, `consorts`, `children`, `birth`, `myth`, `worship`, `festivals`, `appearance` |
| 2 | `iliad` | [iliad.yaml](iliad.yaml) | 2026-12-28 | full | 13 | 19 | `names`, `symbols`, `parents`, `siblings`, `consorts`, `children`, `birth`, `worship`, `festivals` |
| 4 | `odyssey` | [odyssey.yaml](odyssey.yaml) | 2026-12-28 | full | 7 | 11 | `symbols`, `parents`, `siblings`, `consorts`, `children`, `birth`, `myth`, `worship`, `festivals`, `appearance` |
| 5 | `odyseja` | [odyseja.yaml](odyseja.yaml) | 2026-12-28 | partial | 1 | 1 | – |
| 6 | `homeric-hymns` | [homeric-hymns.yaml](homeric-hymns.yaml) | 2026-12-28 | partial | 1 | 2 | – |
| 7 | `apollodorus` | [apollodorus.yaml](apollodorus.yaml) | 2026-12-28 | full | 8 | 12 | `consorts`, `children`, `birth`, `worship`, `festivals`, `appearance`, `variant`, `other` |
| 11 | `metamorphoses` | [metamorphoses.yaml](metamorphoses.yaml) | 2026-12-28 | full | 6 | 9 | `names`, `parents`, `worship`, `appearance` |
| 28 | `edition-notes` | [edition-notes.yaml](edition-notes.yaml) | 2026-12-28 | partial | 6 | 9 | – |
| 29 | `smith` | [smith.yaml](smith.yaml) | 2026-12-28 | partial | 27 | 41 | `children`, `birth`, `festivals` |
| 30 | `bulfinch` | [bulfinch.yaml](bulfinch.yaml) | 2026-12-28 | full | 4 | 6 | `consorts`, `children`, `birth`, `worship`, `festivals`, `appearance` |
| 36 | `hyginus` | [hyginus.yaml](hyginus.yaml) | 2026-12-28 | full | 6 | 7 | `symbols`, `consorts`, `children`, `birth`, `worship`, `festivals`, `appearance` |

Not read, where the coverage is partial:

- `odyseja`: Everything but the passages below.
- `homeric-hymns`: Everything but the passages below.
- `edition-notes`: Frazer’s notes apart from the pages cited and the hits of the name search, and the rest of the introductions and indexes. The notes in the Polish editions. The footnotes under the text in hesiod-hymns, the Iliad, the Odyssey and the Metamorphoses were read where the leads name them, but they have no address in edition-notes and are not recorded; where an index says the same, the index is cited. The notes of Hyginus settle only readings and are left out.
- `smith`: The hits outside the articles named were seen in a line or two only: the Keres as their sisters, the Fates among the protectors of marriage, Nyx as their mother, Zeus and Apollo as leaders of the Fates, and later books in which they are speaking characters (Lucian, and the poem on Proserpina described in smith-1, scan page 783). The Roman Parcae, Nona, Decuma and Morta were not harvested here.

No evidence file here yet, of the sources that cover this pantheon: `iliada`, `przemiany`, `originals`.

No topic is one that every source above is silent on.

## By topic

### `names`

- `hesiod#th1` `theogony 217–222`: Night bore the Destinies and the ruthless avenging Fates, Clotho, Lachesis and Atropos, who give men at their birth both evil and good. They pursue…
- `hesiod#th2` `theogony 901–906`: Zeus married bright Themis, who bore the Horae (Hours), Eunomia (Order), Dike (Justice) and Eirene (Peace), and the Moerae (Fates), Clotho, Lachesis…
- `hesiod#th-899` `theogony 899–906`: Zeus puts Metis into his own belly. Next he marries bright Themis. She bears the Hours, Order, Justice and Peace, and the Fates Clotho, Lachesis and…
- `odyssey#b7-196` `7.196–198`: When Odysseus is home, he will suffer whatever Fate and the dread Spinners spun for him with their thread at his birth, when his mother bore him.
- `apollodorus#a1` `library 1.3.1`: By Themis, daughter of Sky, Zeus has as daughters the Seasons, Peace, Order and Justice, and the Fates, Clotho, Lachesis and Atropus.
- `edition-notes#mi-479` `metamorphoses-2 p. 479`: The Parcae are three sisters who decide the destiny of men, fate in the form of persons. Jupiter may know and reveal their decrees, but he cannot…
- `edition-notes#apollodorus-1-47` `apollodorus-1 p. 47`: Typhon is also called Typhoeus. He is linked above all with the Corycian cave in Cilicia.
- `smith#moira-1` `Moira`: Moira means "a share". As a person she is the deity who gives every human being a fate or share. Homer mostly speaks of only one Moira and names…
- `smith#moira-7` `Moira`: Hesiod calls the Moirae, together with the Keres, daughters of Night and names three: Clotho, who spins; Lachesis, who gives each their lot; and…
- `smith#moira-11` `Moira`: At Delphi there were only two of them, for birth and for death. Smith supposes that the Greeks first had one Moira, then two and at last three.
- `smith#tyche-1` `Tyche`: Tyche, the goddess of chance, is called one of the Moerae as the one who steers the affairs of the world with her rudder.
- `bulfinch#b1-20a` `1 p. 20`: There were three Fates: Clotho, Lachesis and Atropos. Their office was to spin the thread of human destiny. They had shears and cut the thread when…
- `hyginus#g9` `genealogies p. 9`: From Night and Erebus, among many others Fate, Death, Sleep, Dreams, Nemesis, Discord, Old Age and Styx: the three Parcae, that is Clotho, Lachesis…

Silent:

- `iliad`: No hit gives a by-name or explains the name.
- `metamorphoses`: No single Fate is named in the poem; Clotho, Lachesis and Atropos have no hit in the text.

### `domains`

- `hesiod#th1` `theogony 217–222`: Night bore the Destinies and the ruthless avenging Fates, Clotho, Lachesis and Atropos, who give men at their birth both evil and good. They pursue…
- `hesiod#th2` `theogony 901–906`: Zeus married bright Themis, who bore the Horae (Hours), Eunomia (Order), Dike (Justice) and Eirene (Peace), and the Moerae (Fates), Clotho, Lachesis…
- `iliad#b20-127` `20.127–128`: Achilles will suffer whatever Fate spun for him with her thread at his birth, when his mother bore him.
- `iliad#b24-49` `24.48–49`: The Fates have given men an enduring soul, so that a man who has lost a brother or a son weeps and then makes an end.
- `iliad#b24-209` `24.209–212`: Mighty Fate spun with her thread for Hector at his birth, when his mother bore him, that he should be food for dogs far from his parents.
- `iliad#b20-125` `20.125–128`: The gods have come down so that Achilles takes no hurt this day. Afterwards he will suffer whatever Fate spun for him with her thread at his birth.
- `odyssey#b7-196` `7.196–198`: When Odysseus is home, he will suffer whatever Fate and the dread Spinners spun for him with their thread at his birth, when his mother bore him.
- `odyssey#b7-186` `7.186–208`: Alcinous tells the leaders of the Phaeacians that the stranger shall come home without harm. Afterwards he will suffer whatever Fate and the dread…
- `odyseja#b7` `7 p. 193`: Once the stranger is at home, he may settle with the decrees of destiny and with the thread that the hard spinners spun for him when he came from his…
- `apollodorus#a4` `library 1.8.2`: When Meleager, son of Althaea, is seven days old, the Fates come and declare that he shall die when the brand burning on the hearth is burnt out.…
- `apollodorus#a5` `library 1.9.15`: Apollo obtains as a favour of the Fates that Admetus, when he is about to die, may be released from death if someone chooses to die for him; his wife…
- `metamorphoses#b2-654` `2.654`: Ocyrhoe foretells that three goddesses will loose the thread of Chiron's life, so that he can die.
- `metamorphoses#b5-530` `5.530–532`: Proserpina may return to heaven only if she has eaten nothing in the lower world: so the fates have decreed.
- `metamorphoses#b8-451` `8.451–457`: When the daughter of Thestius had borne her son, the three sisters laid a billet of wood on the fire, spun the threads of life with firm thumb and…
- `metamorphoses#b9-429` `9.429–436`: Jupiter tells the quarrelling gods that he too is ruled by the Fates: if he could change them, Aeacus, Rhadamanthus and Minos would not be bent by…
- `metamorphoses#b15-780` `15.780–782`: The gods are moved by the prayers of Venus for Caesar, but cannot break the iron decrees of the ancient sisters; they can only send signs of the…
- `metamorphoses#b15-807` `15.807–815`: Jupiter tells Venus that in the house of the three sisters she can see the records of all that happens, on huge tablets of brass and solid iron that…
- `edition-notes#mi-479` `metamorphoses-2 p. 479`: The Parcae are three sisters who decide the destiny of men, fate in the form of persons. Jupiter may know and reveal their decrees, but he cannot…
- `smith#moira-1` `Moira`: Moira means "a share". As a person she is the deity who gives every human being a fate or share. Homer mostly speaks of only one Moira and names…
- `smith#moira-2` `Moira`: In Homer Moira spins the thread of a person's life at birth, follows their steps and guides what comes of their deeds, as the gods have decided.
- `smith#moira-4` `Moira`: Homer's Moira is not a fixed fate to which the gods must bow. Zeus weighs out the fate of gods and men, and if he wishes he can save even those whom…
- `smith#moira-5` `Moira`: In later authors the Moirae stand on their own at the helm of necessity and guard the fate given to every being by eternal laws; Zeus must submit to…
- `smith#moira-6` `Moira`: Since a life ends with death, the goddess of fate also becomes a goddess of death. Homer names her beside death itself and Apollo, who brings death.
- `smith#moira-7` `Moira`: Hesiod calls the Moirae, together with the Keres, daughters of Night and names three: Clotho, who spins; Lachesis, who gives each their lot; and…
- `smith#moira-12` `Moira`: As goddesses of birth they spin the thread of a new life and foretell the fate of the newborn. Eileithyia is called their companion.
- `smith#moira-14` `Moira`: They know the future and sometimes reveal it, and so are goddesses of prophecy too.
- `bulfinch#b1-20a` `1 p. 20`: There were three Fates: Clotho, Lachesis and Atropos. Their office was to spin the thread of human destiny. They had shears and cut the thread when…
- `hyginus#f171` `fabulae 171 p. 27–28`: On the night Meleager was born the Parcae suddenly appeared in the palace and sang his fate: Clotho said that he would be noble, Lachesis brave…
- `hyginus#f251` `fabulae 251 p. 139`: A chapter lists those who came back from the lower world by leave of the Parcae: Ceres, father Liber, Hercules, Asclepius, Castor and Pollux…

### `symbols`

- `apollodorus#a2` `library 1.6.2`: In the battle with the giants the Fates, fighting with brazen clubs, kill Agrius and Thoas.
- `metamorphoses#b2-654` `2.654`: Ocyrhoe foretells that three goddesses will loose the thread of Chiron's life, so that he can die.
- `metamorphoses#b8-451` `8.451–457`: When the daughter of Thestius had borne her son, the three sisters laid a billet of wood on the fire, spun the threads of life with firm thumb and…
- `metamorphoses#b15-807` `15.807–815`: Jupiter tells Venus that in the house of the three sisters she can see the records of all that happens, on huge tablets of brass and solid iron that…
- `smith#moira-2` `Moira`: In Homer Moira spins the thread of a person's life at birth, follows their steps and guides what comes of their deeds, as the gods have decided.
- `smith#moira-13` `Moira`: Their sign, or rather Clotho's, is the spindle. Some poets tell that they break or cut the thread when a life is to end.
- `smith#moira-17` `Moira`: The oldest artists gave them staffs or sceptres, the sign of rule, and Plato even speaks of their crowns.
- `smith#moira-18` `Moira`: Poets sometimes describe them as old, ugly and even lame women. In art they are grave maidens: Clotho with a spindle or a scroll, Lachesis pointing…
- `bulfinch#b1-20a` `1 p. 20`: There were three Fates: Clotho, Lachesis and Atropos. Their office was to spin the thread of human destiny. They had shears and cut the thread when…

Silent:

- `hesiod`: Both poems were read whole: nothing on this in them.
- `iliad`: No hit names an animal, a plant or an object as belonging here.
- `odyssey`: No hit names an animal, a plant or an object as belonging here.
- `hyginus`: No hit; no thread or spindle is named.

### `parents`

- `hesiod#th1` `theogony 217–222`: Night bore the Destinies and the ruthless avenging Fates, Clotho, Lachesis and Atropos, who give men at their birth both evil and good. They pursue…
- `hesiod#th2` `theogony 901–906`: Zeus married bright Themis, who bore the Horae (Hours), Eunomia (Order), Dike (Justice) and Eirene (Peace), and the Moerae (Fates), Clotho, Lachesis…
- `hesiod#th-899` `theogony 899–906`: Zeus puts Metis into his own belly. Next he marries bright Themis. She bears the Hours, Order, Justice and Peace, and the Fates Clotho, Lachesis and…
- `hesiod#th-213` `theogony 213–218`: Murky Night, though she lies with nobody, bears Blame, Woe and the Hesperides, who guard the golden apples beyond Ocean. She also bears the Destinies…
- `apollodorus#a1` `library 1.3.1`: By Themis, daughter of Sky, Zeus has as daughters the Seasons, Peace, Order and Justice, and the Fates, Clotho, Lachesis and Atropus.
- `smith#moira-7` `Moira`: Hesiod calls the Moirae, together with the Keres, daughters of Night and names three: Clotho, who spins; Lachesis, who gives each their lot; and…
- `smith#themis-1` `Themis`: By another account in Hesiod they are daughters of Zeus and Themis, and sisters of the Horae.
- `smith#moira-8` `Moira`: Later writers call them children of Erebus and Night, of Cronos and Night, of Ge and Oceanus, or of Ananke, Necessity.
- `bulfinch#b1-20b` `1 p. 20`: The Fates were the daughters of Themis (Law), who sits by Jove on his throne and gives him counsel.
- `hyginus#g9` `genealogies p. 9`: From Night and Erebus, among many others Fate, Death, Sleep, Dreams, Nemesis, Discord, Old Age and Styx: the three Parcae, that is Clotho, Lachesis…

Silent:

- `iliad`: No hit names a father or a mother.
- `odyssey`: No hit names a father or a mother.
- `metamorphoses`: No hit.

### `siblings`

- `hesiod#th2` `theogony 901–906`: Zeus married bright Themis, who bore the Horae (Hours), Eunomia (Order), Dike (Justice) and Eirene (Peace), and the Moerae (Fates), Clotho, Lachesis…
- `hesiod#th-899` `theogony 899–906`: Zeus puts Metis into his own belly. Next he marries bright Themis. She bears the Hours, Order, Justice and Peace, and the Fates Clotho, Lachesis and…
- `hesiod#th-213` `theogony 213–218`: Murky Night, though she lies with nobody, bears Blame, Woe and the Hesperides, who guard the golden apples beyond Ocean. She also bears the Destinies…
- `apollodorus#a1` `library 1.3.1`: By Themis, daughter of Sky, Zeus has as daughters the Seasons, Peace, Order and Justice, and the Fates, Clotho, Lachesis and Atropus.
- `smith#moira-7` `Moira`: Hesiod calls the Moirae, together with the Keres, daughters of Night and names three: Clotho, who spins; Lachesis, who gives each their lot; and…
- `smith#themis-1` `Themis`: By another account in Hesiod they are daughters of Zeus and Themis, and sisters of the Horae.
- `smith#moira-10` `Moira`: They give the Erinnyes, who punish evil deeds, their proper tasks, and guide fate together with them. So they are sometimes called the sisters of the…
- `hyginus#g9` `genealogies p. 9`: From Night and Erebus, among many others Fate, Death, Sleep, Dreams, Nemesis, Discord, Old Age and Styx: the three Parcae, that is Clotho, Lachesis…

Silent:

- `iliad`: No hit names a brother or a sister.
- `odyssey`: No hit names a brother or a sister.

### `consorts`

No passage.

Silent:

- `hesiod`: Both poems were read whole: nothing on this in them.
- `iliad`: No hit names a husband, a wife or a lover.
- `odyssey`: No hit names a husband, a wife or a lover.
- `apollodorus`: No passage names a consort.
- `bulfinch`: Every hit was read in context; none tells it.
- `hyginus`: No hit.

### `children`

No passage.

Silent:

- `hesiod`: Both poems were read whole: nothing on this in them.
- `iliad`: No hit names a child.
- `odyssey`: No hit names a child.
- `apollodorus`: No passage names a child.
- `smith`: No article read names children of the Fates.
- `bulfinch`: Every hit was read in context; none tells it.
- `hyginus`: No hit.

### `birth`

No passage.

Silent:

- `hesiod`: Both poems were read whole: nothing on this in them.
- `iliad`: No hit tells of a birth or a childhood.
- `odyssey`: No hit tells of a birth or a childhood.
- `apollodorus`: Only the parents are named (1.3.1).
- `smith`: No tale of their birth stands in the articles read, only their parents.
- `bulfinch`: Every hit was read in context; none tells it.
- `hyginus`: No hit beyond the parents.

### `myth`

28 passages in 16 stories: under "By story" below.

Silent:

- `hesiod`: Both poems were read whole: nothing on this in them.
- `odyssey`: No hit tells a story.

### `worship`

- `smith#moira-9` `Moira`: As daughters of Zeus they agree with his counsels. He is called their guide, and they were shown with him in temples and works of art, as at Megara…
- `smith#moira-16` `Moira`: They had sanctuaries in many places in Greece, such as Corinth, Sparta, Olympia and Thebes. Near Sicyon they were given the same yearly sacrifices as…
- `smith#theocosmus-1` `Theocosmus`: At Megara the Hours and the Fates stood above the head of the statue of Zeus by Theocosmus.

Silent:

- `hesiod`: Both poems were read whole: nothing on this in them.
- `iliad`: No hit names a cult, a temple, a sacrifice or a prayer.
- `odyssey`: No hit names a cult, a temple, a sacrifice or a prayer.
- `apollodorus`: No passage names a cult or a sacrifice.
- `metamorphoses`: No hit.
- `bulfinch`: Every hit was read in context; none tells it.
- `hyginus`: No hit.

### `festivals`

No passage.

Silent:

- `hesiod`: Both poems were read whole: nothing on this in them.
- `iliad`: No hit names a festival.
- `odyssey`: No hit names a festival.
- `apollodorus`: No passage names a feast of theirs.
- `smith`: No article read names a festival of the Fates.
- `bulfinch`: Every hit was read in context; none tells it.
- `hyginus`: No hit.

### `appearance`

- `iliad#b18-535` `18.535–538`: In the battle on the shield of Achilles deadly Fate moves with Strife and Tumult. She holds one man alive, fresh-wounded, another unhurt, and drags a…
- `smith#theocosmus-1` `Theocosmus`: At Megara the Hours and the Fates stood above the head of the statue of Zeus by Theocosmus.
- `smith#moira-17` `Moira`: The oldest artists gave them staffs or sceptres, the sign of rule, and Plato even speaks of their crowns.
- `smith#moira-18` `Moira`: Poets sometimes describe them as old, ugly and even lame women. In art they are grave maidens: Clotho with a spindle or a scroll, Lachesis pointing…

Silent:

- `hesiod`: Both poems were read whole: nothing on this in them.
- `odyssey`: No hit describes a look.
- `apollodorus`: No passage describes them; the brazen clubs (1.6.2) are their weapons.
- `metamorphoses`: No hit describes them; only "ancient".
- `bulfinch`: Every hit was read in context; none tells it.
- `hyginus`: No hit.

### `variant`

- `hesiod#th2` `theogony 901–906`: Zeus married bright Themis, who bore the Horae (Hours), Eunomia (Order), Dike (Justice) and Eirene (Peace), and the Moerae (Fates), Clotho, Lachesis… Note: Disagrees with 217–222 of the same poem, where Night bears them without a father.
- `iliad#b24-525` `24.525–526`: It is the gods who have spun the thread for wretched mortals, that they should live in pain, while they themselves are without sorrow. Note: Achilles speaks to Priam. Elsewhere in the poem Fate spins (20.127–128, 24.209–210).
- `odyssey#b4-207` `4.207–208`: It is the son of Cronos who spins the thread of good fortune for a man at his marriage and at his birth. Note: Menelaus speaks. Disagrees with 7.196–198, where Fate and the Spinners spin.
- `odyssey#b11-139` `11.139`: Odysseus says that the gods themselves have spun the thread of what Teiresias foretells. Note: Disagrees with 7.196–198. The gods spin also at 3.208 (scan page 107) and 8.579 (scan page 325).
- `odyssey#b16-64` `16.63–64`: Eumaeus says that a god has spun for the stranger the lot of wandering through many cities. Note: Disagrees with 7.196–198.
- `odyssey#b20-195` `20.195–196`: The gods bring misery on far-wandering men whenever they spin for them the threads of trouble, even if they are kings. Note: Philoetius, the herdsman, speaks. Disagrees with 7.196–198.
- `edition-notes#fr1-167` `apollodorus-1 p. 166–167`: In Antoninus Liberalis it was the Fates and Ilithyia who held back the birth of Hercules. Note: Frazer’s note to Library 2.4.5; Antoninus Liberalis is not on the list. The stored text has “I\[lithyia” for Ilithyia. Disagrees with Library 2.4.5…
- `edition-notes#fr2-68` `apollodorus-2 p. 68`: Catullus describes the Fates singing at the wedding of Peleus and Thetis; in Pindar it is the Muses who sing. Note: Frazer’s note to Library 3.13.5, which says only that the gods celebrated the marriage with feast and song. Catullus and Pindar are not on the list.
- `smith#moira-5` `Moira`: In later authors the Moirae stand on their own at the helm of necessity and guard the fate given to every being by eternal laws; Zeus must submit to… Note: Disagrees with moira-4 on the power of Zeus. Refs: Aeschyl. Prom. 511, 515; Herod. i. 91.
- `smith#themis-1` `Themis`: By another account in Hesiod they are daughters of Zeus and Themis, and sisters of the Horae. Note: Disagrees with moira-7. Refs: Hes. Theog. 901, &amp;c.; Apollod. i. 3. § 1.
- `smith#moira-8` `Moira`: Later writers call them children of Erebus and Night, of Cronos and Night, of Ge and Oceanus, or of Ananke, Necessity. Note: Disagrees with moira-7. Refs: Cic. de Nat. Deor. iii. 17; Tzetz. ad Lyc. 406; Athenag. 15; Lycoph. 144; Plat. de Re Publ. p. 617.
- `smith#moira-11` `Moira`: At Delphi there were only two of them, for birth and for death. Smith supposes that the Greeks first had one Moira, then two and at last three. Note: Disagrees with moira-7 on the number. The development is Smith's guess. Refs: Paus. x. 24. § 4; Plut. de Tranq. An. 15.
- `smith#tyche-1` `Tyche`: Tyche, the goddess of chance, is called one of the Moerae as the one who steers the affairs of the world with her rudder. Note: Disagrees with the three names in moira-7. Refs: Paus. vii. 26. § 3; Pind. Fragm. 75. An inscription at Athens called Aphrodite Urania the oldest of…
- `hyginus#f174a` `fabulae 174 p. 29`: At the birth of Meleager a burning brand is said to have appeared in the palace. The Parcae came there and sang to Meleager his fate: he would live as… Note: Variant: all three speak together, and the brand appears by itself (against f171).

Silent:

- `apollodorus`: The text gives one parentage and reports no other.

### `other`

- `hesiod#th-123` `theogony 123`: Erebus and black Night come forth from Chaos.
- `iliad#b16-433` `16.433–443`: Zeus grieves that his son Sarpedon is fated to be slain by Patroclus and thinks of carrying him out of the war alive. Hera answers that a mortal man…
- `iliad#b18-117` `18.117–119`: Achilles says that not even mighty Heracles escaped death, though he was most dear to Zeus: fate overcame him, and the wrath of Hera.
- `iliad#b20-112` `20.112–114`: White-armed Hera sees the son of Anchises go out to face the son of Peleus. She gathers the gods and speaks among them.
- `odyssey#b7-10` `7.10–11`: Alcinous is king over all the Phaeacians, and the people listen to him as to a god.
- `homeric-hymns#hm-3-97` `3.97–101`: Only Eilithyia, goddess of sore travail, has not heard of Leto's trouble. She sits on the top of Olympus beneath golden clouds, kept there by Hera out…
- `edition-notes#apollodorus-1-92` `apollodorus-1 p. 92`: A note explains that the Maiden who sent Alcestis back is Persephone.
- `smith#moira-3` `Moira`: Homer gives her no appearance, no attributes and no parents.
- `smith#moira-4` `Moira`: Homer's Moira is not a fixed fate to which the gods must bow. Zeus weighs out the fate of gods and men, and if he wishes he can save even those whom…
- `smith#moira-9` `Moira`: As daughters of Zeus they agree with his counsels. He is called their guide, and they were shown with him in temples and works of art, as at Megara…
- `smith#moira-10` `Moira`: They give the Erinnyes, who punish evil deeds, their proper tasks, and guide fate together with them. So they are sometimes called the sisters of the…
- `bulfinch#b1-20c` `1 p. 20`: The Erinnyes, or Furies, were three goddesses who punished by their secret stings the crimes of those who escaped or defied public justice.

Silent:

- `apollodorus`: 'It was fated' with a small letter (1.9.21, 1.9.22, 2.4.7 and elsewhere) does not name them.

## By story

### `abduction-of-persephone`

- `smith#moira-15` `Moira`: Together with the Charites they lead Persephone out of the lower world up into the light.

### `alcestis`

- `apollodorus#a5` `library 1.9.15`: Apollo obtains as a favour of the Fates that Admetus, when he is about to die, may be released from death if someone chooses to die for him; his wife…
- `apollodorus#l-1-9-14` `library 1.9.14–15`: Admetus reigns over Pherae, and Apollo serves him as his thrall.
- `smith#admetus-1` `Admetus`: Apollo won from them that Admetus should be spared from death if his father, mother or wife would die for him.
- `bulfinch#b23-247` `23 p. 247–248`: Admetus fell ill and was near death. Apollo prevailed on the Fates to spare him if someone else agreed to die for him. His wife Alcestis offered…

### `birth-of-heracles`

- `edition-notes#fr1-167` `apollodorus-1 p. 166–167`: In Antoninus Liberalis it was the Fates and Ilithyia who held back the birth of Hercules.

### `death-of-achilles`

- `iliad#b19-409` `19.409–410`: The horse Xanthus tells Achilles that his day of doom is near, and that the cause will be a mighty god and overpowering Fate.

### `death-of-patroclus`

- `iliad#b16-849` `16.849–850`: The dying Patroclus says that it was baneful Fate and the son of Leto that killed him, and of men Euphorbus.

### `death-of-sarpedon`

- `iliad#b16-433` `16.433–443`: Zeus grieves that his son Sarpedon is fated to be slain by Patroclus and thinks of carrying him out of the war alive. Hera answers that a mortal man…

### `galinthias`

- `smith#galinthias-1` `Galinthias`: At Hera's request they and Eileithyia tried to hold back the birth of Heracles. Galinthias ran in with the false news that the child was born. They…

### `gigantomachy`

- `apollodorus#a2` `library 1.6.2`: In the battle with the giants the Fates, fighting with brazen clubs, kill Agrius and Thoas.
- `apollodorus#l-1-6-1` `library 1.6.1`: Earth, vexed because of the Titans, brings forth the giants, whom she had by Sky.
- `smith#thoon-1` `Thoon`: They killed Thoon, one of the Gigantes.

### `invention-of-letters`

- `hyginus#f277` `fabulae 277 p. 152`: In the list of inventors: the Parcae, Clotho, Lachesis and Atropos, found seven Greek letters; others say that Mercury found them from the flight of…

### `meleagers-brand`

- `apollodorus#a4` `library 1.8.2`: When Meleager, son of Althaea, is seven days old, the Fates come and declare that he shall die when the brand burning on the hearth is burnt out.…
- `apollodorus#l-1-8-3` `library 1.8.3`: Meleager gives the boar's skin to Atalanta. The sons of Thestius take it from her, and he slays them in a rage. From grief for her brothers Althaea…
- `metamorphoses#b8-451` `8.451–457`: When the daughter of Thestius had borne her son, the three sisters laid a billet of wood on the fire, spun the threads of life with firm thumb and…
- `smith#meleager-1` `Meleager`: When Meleager was seven days old they came and said that he would die as soon as the piece of wood on the hearth had burned up. His mother Althaea put…
- `hyginus#f171` `fabulae 171 p. 27–28`: On the night Meleager was born the Parcae suddenly appeared in the palace and sang his fate: Clotho said that he would be noble, Lachesis brave…
- `hyginus#f174a` `fabulae 174 p. 29`: At the birth of Meleager a burning brand is said to have appeared in the palace. The Parcae came there and sang to Meleager his fate: he would live as…
- `hyginus#f174b` `fabulae 174 p. 29`: When Meleager had killed her brothers, Althaea, mindful of what the Parcae had laid down, took the brand from the chest and threw it into the fire…

### `peleus-and-thetis`

- `edition-notes#fr2-68` `apollodorus-2 p. 68`: Catullus describes the Fates singing at the wedding of Peleus and Thetis; in Pindar it is the Muses who sing.

### `pelops`

- `smith#pelops-1` `Pelops`: Clotho took the boy Pelops out of the cauldron in which the gods had made him whole again.

### `scales-of-zeus`

- `iliad#b22-209` `22.209–213`: Zeus lifts his golden scales and sets in them two fates of death, one for Achilles and one for Hector. Hector's day of doom sinks, and Apollo leaves…

### `thieves-of-the-sacred-honey`

- `smith#laius-1` `Laius`: Four Cretans went into the holy cave of bees to steal honey and saw the cradle of the infant Zeus. Zeus wanted to strike them with lightning, but the…

### `typhoeus`

- `apollodorus#a3` `library 1.6.3`: When Zeus pursues Typhon to the mountain called Nysa, the Fates beguile the fugitive: persuaded that he will be strengthened by them, he tastes of the…
- `edition-notes#fr1-50` `apollodorus-1 p. 50`: The story that the Fates deceived Typhon seems to be told nowhere else.

### `wrath-of-achilles`

- `iliad#b19-86` `19.86–89`: Agamemnon says that not he is to blame, but Zeus and Fate and Erinys that walks in darkness: they cast fierce blindness on his soul on the day he took…
