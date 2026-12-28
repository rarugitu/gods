# Evidence for `greek/eos`

Written by `node tools/evidence/check.ts --index greek/eos` from the evidence files of this folder. Do not edit it: change an evidence file and run the command again.

An overview in three parts: the sources that were harvested; what they have on each topic; and what they have on each story. Under a topic and under a story a passage has one line, in the order of the sources' rank: its name, its address and the opening of what it says, in the Harvester's words. The name is `source#id`: the passage with that id in the file of that source. The whole of what a passage says, its scan pages, its quotes, its note and the forms of its names are in that file, and so is the record of each search.

## Sources

| Rank | Source | File | Harvested | Coverage | Passages | Quotes | Silent on |
|---|---|---|---|---|---|---|---|
| 1 | `hesiod` | [hesiod.yaml](hesiod.yaml) | 2026-12-28 | full | 6 | 12 | `symbols`, `birth`, `myth`, `worship`, `festivals` |
| 2 | `iliad` | [iliad.yaml](iliad.yaml) | 2026-12-28 | full | 8 | 11 | `symbols`, `parents`, `siblings`, `children`, `birth`, `myth`, `worship`, `festivals` |
| 3 | `iliada` | [iliada.yaml](iliada.yaml) | 2026-12-28 | partial | 1 | 1 | – |
| 4 | `odyssey` | [odyssey.yaml](odyssey.yaml) | 2026-12-28 | full | 11 | 17 | `parents`, `siblings`, `birth`, `worship`, `festivals` |
| 6 | `homeric-hymns` | [homeric-hymns.yaml](homeric-hymns.yaml) | 2026-12-28 | full | 6 | 11 | `symbols`, `children`, `birth`, `worship`, `festivals` |
| 7 | `apollodorus` | [apollodorus.yaml](apollodorus.yaml) | 2026-12-28 | full | 10 | 16 | `names`, `symbols`, `birth`, `worship`, `festivals`, `appearance` |
| 11 | `metamorphoses` | [metamorphoses.yaml](metamorphoses.yaml) | 2026-12-28 | full | 14 | 29 | `parents`, `birth`, `festivals` |
| 12 | `przemiany` | [przemiany.yaml](przemiany.yaml) | 2026-12-28 | partial | 1 | 1 | – |
| 28 | `edition-notes` | [edition-notes.yaml](edition-notes.yaml) | 2026-12-28 | partial | 9 | 13 | – |
| 29 | `smith` | [smith.yaml](smith.yaml) | 2026-12-28 | partial | 20 | 23 | `worship`, `festivals` |
| 30 | `bulfinch` | [bulfinch.yaml](bulfinch.yaml) | 2026-12-28 | full | 7 | 11 | `names`, `birth`, `worship`, `festivals` |
| 36 | `hyginus` | [hyginus.yaml](hyginus.yaml) | 2026-12-28 | full | 6 | 9 | `names`, `domains`, `symbols`, `birth`, `worship`, `festivals`, `appearance` |

Not read, where the coverage is partial:

- `iliada`: Everything but the passages below.
- `przemiany`: Everything but the passages below.
- `edition-notes`: Frazer’s notes apart from the pages cited and the hits of the name search, and the rest of the introductions and indexes. The notes in the Polish editions. The footnotes under the text in hesiod-hymns, the Iliad, the Odyssey and the Metamorphoses were read where the leads name them, but they have no address in edition-notes and are not recorded; where an index says the same, the index is cited. The notes of Hyginus settle only readings and are left out.
- `smith`: The hits outside the articles named were seen in a line or two only: her children under their own articles (Emathion, Hesperus, Phosphorus, Zephyrus), the surname Pallantias, a statue group at Olympia in the life of Lycius, and the Latin name Aurora, which is also a common word.

No evidence file here yet, of the sources that cover this pantheon: `odyseja`, `originals`.

No topic is one that every source above is silent on.

## By topic

### `names`

- `hesiod#th2` `theogony 378–382`: Eos bore to Astraeus the strong-hearted winds: brightening Zephyrus, headlong Boreas, and Notus. After these Erigeneia bore the star Eosphorus…
- `hesiod#wd1` `works-and-days 609–611`: The time to cut the grapes is when Orion and Sirius have come into mid-heaven and rosy-fingered Dawn sees Arcturus.
- `iliad#b1-477` `1.475–477`: Dawn is early and rosy-fingered; when she appears, men set sail.
- `iliad#b8-1` `8.1`: Dawn the saffron-robed spreads over the face of all the earth.
- `iliad#b8-564` `8.564–565`: The horses of the Trojans stand by the chariots and wait for fair-throned Dawn.
- `odyssey#b2-1` `2.1`: Early Dawn is called the rosy-fingered.
- `homeric-hymns#hm1` `4.184–185`: The early-born was rising from deep-flowing Ocean, bringing light to men, when Apollo came to Onchestus.
- `metamorphoses#b9-421` `9.421–422`: Among the gods who ask for youth to be given back to their favourites, Pallantis laments the old age of her husband.
- `metamorphoses#b15-189` `15.189–191`: Pallantias, herald of the morning, colours the sky for the coming of Phoebus.
- `edition-notes#ew-609` `hesiod-hymns p. 609`: Erigeneia is Eos, the “Early-born”.
- `edition-notes#mi-441` `metamorphoses-2 p. 441`: Aurora, goddess of the morning, is the daughter of the Titan Pallas and is therefore called Pallantias and Pallantis. She is the wife of Tithonus.
- `smith#eos-1` `Eos`: Eos, in Latin Aurora, is the goddess of the red of morning, who brings up the light of day from the east. She is a daughter of Hyperion and Theia or…
- `smith#eos-4` `Eos`: In Homer she does not only announce Helios but goes with him all day until the evening. The tragic poets make her one with Hemera, the day, of whom…
- `smith#tithonus-1` `Tithonus`: From him a worn-out old man was called "a Tithonus" in a saying.

Silent:

- `apollodorus`: The translation prints only 'Dawn'; no passage explains the name or gives a by-name.
- `bulfinch`: Every hit was read in context; none tells it.
- `hyginus`: No hit explains the name; the Greek name is not printed.

### `domains`

- `hesiod#th1` `theogony 371–374`: Theia bore to Hyperion Helius (Sun), Selene (Moon) and Eos (Dawn), who shines upon all on earth and upon the gods in heaven.
- `iliad#b2-48` `2.48–49`: The goddess Dawn goes up to high Olympus to announce the light to Zeus and the other immortals.
- `iliad#b11-1` `11.1–2`: Dawn rises from her couch beside lordly Tithonus to bring light to immortals and to mortal men.
- `iliad#b19-1` `19.1–2`: Dawn the saffron-robed rises from the streams of Oceanus to bring light to immortals and to mortal men.
- `iliad#b23-226` `23.226–228`: The star of morning goes forth to herald light over the earth; after it saffron-robed Dawn follows and spreads over the sea.
- `iliada#b11-1` `11.1–2`: Dawn wakes from the bed of Tithonus and brings the longed-for light to gods and men.
- `odyssey#b5-1` `5.1–2`: Dawn rises from her couch beside lordly Tithonus to bear light to the immortals and to mortal men.
- `odyssey#b23-347` `23.347–348`: When Odysseus has slept, Athene rouses golden-throned Dawn from Oceanus to bring light to men.
- `homeric-hymns#hm1` `4.184–185`: The early-born was rising from deep-flowing Ocean, bringing light to men, when Apollo came to Onchestus.
- `apollodorus#a4` `library 1.6.1`: Zeus forbids the Dawn, the Moon and the Sun to shine while he culls the simple with which Earth wanted to save the giants.
- `metamorphoses#b2-112` `2.112–115`: Aurora, who keeps watch in the reddening dawn, opens her purple gates and her halls glowing with roses; the stars flee, and the morning star goes…
- `metamorphoses#b7-700` `7.700–708`: In the second month of his marriage to Procris, Cephalus is setting nets when the golden goddess of the dawn sees him from the top of Hymettus and…
- `metamorphoses#b13-583` `13.583–599`: With streaming hair she falls at the knees of Jove. She calls herself the least of the goddesses, with few temples in the world, though at each new…
- `metamorphoses#b13-620` `13.620–622`: Aurora still weeps for her son, and her tears are the dew over the whole world.
- `metamorphoses#b15-189` `15.189–191`: Pallantias, herald of the morning, colours the sky for the coming of Phoebus.
- `edition-notes#mi-441` `metamorphoses-2 p. 441`: Aurora, goddess of the morning, is the daughter of the Titan Pallas and is therefore called Pallantias and Pallantis. She is the wife of Tithonus.
- `smith#eos-1` `Eos`: Eos, in Latin Aurora, is the goddess of the red of morning, who brings up the light of day from the east. She is a daughter of Hyperion and Theia or…
- `smith#eos-3` `Eos`: At the end of the night she rises from the bed of her beloved Tithonus and drives up from the river Oceanus to heaven, in a chariot drawn by the swift…
- `smith#eos-4` `Eos`: In Homer she does not only announce Helios but goes with him all day until the evening. The tragic poets make her one with Hemera, the day, of whom…
- `bulfinch#b1-13` `1 p. 13`: The Dawn, like the Sun and the Moon, was thought to rise out of the Ocean in the east and to drive through the air, giving light to gods and men.

Silent:

- `hyginus`: No hit says it; she comes "in the morning time" (f189a).

### `symbols`

- `odyssey#b23-241` `23.241–246`: To lengthen the night for Odysseus and Penelope, Athene holds Dawn back at the streams of Oceanus and does not let her yoke her swift horses. They are…
- `metamorphoses#b3-149` `3.149–150`: Aurora brings back the day on her saffron car.
- `smith#eos-3` `Eos`: At the end of the night she rises from the bed of her beloved Tithonus and drives up from the river Oceanus to heaven, in a chariot drawn by the swift…
- `smith#pegasus-1` `Pegasus`: Later writers call Pegasus the horse of Eos.

Silent:

- `hesiod`: Both poems were read whole: nothing on this in them.
- `iliad`: No hit names an animal, a plant or an object as belonging here.
- `homeric-hymns`: The hymns were read whole: nothing on this in them.
- `apollodorus`: No passage names an attribute of hers.
- `hyginus`: No hit.

### `parents`

- `hesiod#th1` `theogony 371–374`: Theia bore to Hyperion Helius (Sun), Selene (Moon) and Eos (Dawn), who shines upon all on earth and upon the gods in heaven.
- `homeric-hymns#hm5` `31.4–7`: Hyperion wedded Euryphaessa, his own sister, who bore him rosy-armed Eos, rich-tressed Selene and tireless Helios.
- `apollodorus#a1` `library 1.2.2`: To Hyperion and Thia are born Dawn, Sun and Moon.
- `edition-notes#mi-441` `metamorphoses-2 p. 441`: Aurora, goddess of the morning, is the daughter of the Titan Pallas and is therefore called Pallantias and Pallantis. She is the wife of Tithonus.
- `smith#eos-1` `Eos`: Eos, in Latin Aurora, is the goddess of the red of morning, who brings up the light of day from the east. She is a daughter of Hyperion and Theia or…
- `smith#eos-2` `Eos`: Ovid calls her a daughter of Pallas.
- `smith#titan-1` `Titan`: The Titans are the sons and daughters of Uranus and Ge: Oceanus, Coeus, Crius, Hyperion, Iapetus, Cronus, Theia, Rheia, Themis, Mnemosyne, Phoebe and…
- `bulfinch#b1-15` `1 p. 15`: Hyperion was the father of the Sun, the Moon and the Dawn.
- `hyginus#g11a` `genealogies p. 11`: From Hyperion and Thia: the Sun, the Moon and Aurora.

Silent:

- `iliad`: No hit names a father or a mother.
- `odyssey`: No hit names a father or a mother.
- `metamorphoses`: The by-names Pallantis and Pallantias stand without an explanation in the text; only the index gives a father.

### `siblings`

- `hesiod#th1` `theogony 371–374`: Theia bore to Hyperion Helius (Sun), Selene (Moon) and Eos (Dawn), who shines upon all on earth and upon the gods in heaven.
- `homeric-hymns#hm5` `31.4–7`: Hyperion wedded Euryphaessa, his own sister, who bore him rosy-armed Eos, rich-tressed Selene and tireless Helios.
- `apollodorus#a1` `library 1.2.2`: To Hyperion and Thia are born Dawn, Sun and Moon.
- `smith#eos-1` `Eos`: Eos, in Latin Aurora, is the goddess of the red of morning, who brings up the light of day from the east. She is a daughter of Hyperion and Theia or…
- `bulfinch#b1-15` `1 p. 15`: Hyperion was the father of the Sun, the Moon and the Dawn.
- `bulfinch#b26-282a` `26 p. 282`: The goddess of the Dawn, like her sister the Moon, sometimes fell in love with mortals. Her favourite was Tithonus, son of Laomedon, king of Troy. She…
- `hyginus#g11a` `genealogies p. 11`: From Hyperion and Thia: the Sun, the Moon and Aurora.

Silent:

- `iliad`: No hit names a brother or a sister.
- `odyssey`: No hit names a brother or a sister.

### `consorts`

- `hesiod#th2` `theogony 378–382`: Eos bore to Astraeus the strong-hearted winds: brightening Zephyrus, headlong Boreas, and Notus. After these Erigeneia bore the star Eosphorus…
- `hesiod#th3` `theogony 984–985`: Eos bore to Tithonus brazen-crested Memnon, king of the Ethiopians, and the Lord Emathion.
- `hesiod#th4` `theogony 986–991`: To Cephalus she bore a splendid son, strong Phaethon, a man like the gods. Aphrodite seized him when he was young and made him keeper of her shrine by…
- `hesiod#th-375` `theogony 375–380`: Eurybia is joined in love to Crius and bears great Astraeus, and Pallas and Perses. And Eos bears to Astraeus the strong-hearted winds Zephyrus…
- `iliad#b11-1` `11.1–2`: Dawn rises from her couch beside lordly Tithonus to bring light to immortals and to mortal men.
- `iliada#b11-1` `11.1–2`: Dawn wakes from the bed of Tithonus and brings the longed-for light to gods and men.
- `odyssey#b5-1` `5.1–2`: Dawn rises from her couch beside lordly Tithonus to bear light to the immortals and to mortal men.
- `odyssey#b5-121` `5.118–124`: Rosy-fingered Dawn took Orion to herself. The gods begrudged her this, until in Ortygia chaste Artemis killed him with her gentle shafts.
- `odyssey#b15-250` `15.249–251`: Golden-throned Dawn carried off Cleitus, son of Mantius, because of his beauty, so that he might live with the immortals.
- `odyssey#b5-116` `5.116–124`: Calypso shudders and calls the gods cruel, because they begrudge goddesses a mortal husband. When rosy-fingered Dawn took Orion, the gods begrudged…
- `homeric-hymns#hm3` `5.218–224`: Golden-throned Eos carried off Tithonus, who was like the gods, and asked Zeus that he should be deathless and live for ever. Zeus granted it. Queenly…
- `homeric-hymns#hm-5-191` `5.191–219`: Aphrodite tells Anchises not to fear; he shall have a son, Aeneas. His people have always been most like the gods in beauty. Zeus carried off…
- `apollodorus#a2` `library 1.2.4`: To Dawn and Astraeus are born winds and stars.
- `apollodorus#a3` `library 1.4.4`: Dawn falls in love with Orion, carries him off and brings him to Delos; for Aphrodite causes her to be perpetually in love, because she had bedded…
- `apollodorus#a5` `library 1.9.4`: Dawn falls in love with Cephalus, son of Deion and Diomede and husband of Procris, and carries him off.
- `apollodorus#a6` `library 3.12.4`: The Dawn snatches away Tithonus, a son of Laomedon, for love, and brings him to Ethiopia, where she bears him two sons, Emathion and Memnon.
- `apollodorus#a7` `library 3.14.3`: Dawn loves Cephalus, a son of Hermes and Herse, carries him off and in Syria bears him a son Tithonus, who had a son Phaethon.
- `apollodorus#l-3-12-3` `library 3.12.3–4`: Laomedon has five sons, Tithonus the first of them named. The Dawn snatches Tithonus away for love and brings him to Ethiopia, where she bears him…
- `metamorphoses#b9-421` `9.421–422`: Among the gods who ask for youth to be given back to their favourites, Pallantis laments the old age of her husband.
- `edition-notes#ew-608` `hesiod-hymns p. 608`: Eos (Dawn), daughter of Hyperion, bears Memnon to Tithonus and Phaethon to Cephalus.
- `edition-notes#fr2-82` `apollodorus-2 p. 82`: Euripides tells how Dawn once snatched Cephalus up to the gods for love.
- `edition-notes#mi-441` `metamorphoses-2 p. 441`: Aurora, goddess of the morning, is the daughter of the Titan Pallas and is therefore called Pallantias and Pallantis. She is the wife of Tithonus.
- `edition-notes#mi-496` `metamorphoses-2 p. 496`: Tithonus, son of Laomedon, is the husband of Aurora and father of Memnon. His wife had gained eternal life for him, but not eternal youth.
- `smith#eos-5` `Eos`: She carried off Orion, but the gods were angry with her for it, until Artemis killed him with a gentle arrow. Apollodorus says that she took him to…
- `smith#eos-7` `Eos`: She took Tithonus in the same way, and bore him Emathion and Memnon. She asked Zeus to make him immortal but forgot to ask for eternal youth. While he…
- `smith#tithonus-1` `Tithonus`: From him a worn-out old man was called "a Tithonus" in a saying.
- `smith#eos-10` `Eos`: By Astraeus she is the mother of the winds Zephyrus, Boreas and Notus, of Heosphorus, the morning star, and of the other stars.
- `smith#eos-11` `Eos`: She carried Cephalus off from the top of Mount Hymettus to Syria and had a son by him, Phaeton or Tithonus. Later she gave him back to his wife…
- `bulfinch#b26-282a` `26 p. 282`: The goddess of the Dawn, like her sister the Moon, sometimes fell in love with mortals. Her favourite was Tithonus, son of Laomedon, king of Troy. She…
- `hyginus#g11b` `genealogies p. 11`: From Astraeus and Aurora the winds Zephyrus, Boreas, Notus and Favonius.
- `hyginus#f189a` `fabulae 189 p. 120`: Cephalus and Procris loved each other and had sworn to lie with no one else. When Cephalus went out to hunt at dawn, Aurora, the wife of Tithonus…
- `hyginus#f270` `fabulae 270 p. 145`: In the list of the most beautiful men: Cephalus, son of Pandion, whom Aurora loved, and Tithonus, son of Laomedon, the husband of Aurora.

### `children`

- `hesiod#th2` `theogony 378–382`: Eos bore to Astraeus the strong-hearted winds: brightening Zephyrus, headlong Boreas, and Notus. After these Erigeneia bore the star Eosphorus…
- `hesiod#th3` `theogony 984–985`: Eos bore to Tithonus brazen-crested Memnon, king of the Ethiopians, and the Lord Emathion.
- `hesiod#th4` `theogony 986–991`: To Cephalus she bore a splendid son, strong Phaethon, a man like the gods. Aphrodite seized him when he was young and made him keeper of her shrine by…
- `hesiod#th-375` `theogony 375–380`: Eurybia is joined in love to Crius and bears great Astraeus, and Pallas and Perses. And Eos bears to Astraeus the strong-hearted winds Zephyrus…
- `odyssey#b4-187` `4.187–188`: The glorious son of the bright Dawn killed Antilochus.
- `apollodorus#a2` `library 1.2.4`: To Dawn and Astraeus are born winds and stars.
- `apollodorus#a6` `library 3.12.4`: The Dawn snatches away Tithonus, a son of Laomedon, for love, and brings him to Ethiopia, where she bears him two sons, Emathion and Memnon.
- `apollodorus#a7` `library 3.14.3`: Dawn loves Cephalus, a son of Hermes and Herse, carries him off and in Syria bears him a son Tithonus, who had a son Phaethon.
- `apollodorus#e1` `epitome 5.3`: Memnon, the son of Tithonus and the Dawn, comes to Troy with a great force of Ethiopians against the Greeks, slays many of them, Antilochus among…
- `apollodorus#l-3-12-3` `library 3.12.3–4`: Laomedon has five sons, Tithonus the first of them named. The Dawn snatches Tithonus away for love and brings him to Ethiopia, where she bears him…
- `metamorphoses#b13-576` `13.576–582`: Aurora had helped the Trojans, but has no time to mourn Troy: she has seen her son Memnon fall by the spear of Achilles. The red of the morning sky…
- `przemiany#b13-629` `13.629–630`: Even today Dawn remembers her son and grieves for him; to this day her tears flow as drops of dew.
- `edition-notes#ew-xxx` `hesiod-hymns p. xxx`: In the lost Aethiopis, Antilochus is slain by Memnon and avenged by Achilles.
- `edition-notes#ew-608` `hesiod-hymns p. 608`: Eos (Dawn), daughter of Hyperion, bears Memnon to Tithonus and Phaethon to Cephalus.
- `edition-notes#fr2-82b` `apollodorus-2 p. 82`: In Hesiod and Pausanias Phaethon is a son of Cephalus and the Dawn or Day; by another account, which seems more usual, his father was the Sun.
- `edition-notes#mi-496` `metamorphoses-2 p. 496`: Tithonus, son of Laomedon, is the husband of Aurora and father of Memnon. His wife had gained eternal life for him, but not eternal youth.
- `smith#eos-7` `Eos`: She took Tithonus in the same way, and bore him Emathion and Memnon. She asked Zeus to make him immortal but forgot to ask for eternal youth. While he…
- `smith#eos-9` `Eos`: When her son Memnon was going to fight Achilles she asked Hephaestus to give her arms for him. When he was killed her tears fell as morning dew.
- `smith#eos-10` `Eos`: By Astraeus she is the mother of the winds Zephyrus, Boreas and Notus, of Heosphorus, the morning star, and of the other stars.
- `smith#eos-11` `Eos`: She carried Cephalus off from the top of Mount Hymettus to Syria and had a son by him, Phaeton or Tithonus. Later she gave him back to his wife…
- `bulfinch#b26-282c` `26 p. 282`: Memnon was the son of Aurora and Tithonus. He was king of the Ethiopians and lived in the farthest east, on the shore of Ocean.
- `bulfinch#b26-283` `26 p. 283`: Achilles killed Memnon before Troy. Aurora, who watched from the sky, sent his brothers the Winds to carry his body to the banks of the river Esepus.…
- `hyginus#g11b` `genealogies p. 11`: From Astraeus and Aurora the winds Zephyrus, Boreas, Notus and Favonius.

Silent:

- `iliad`: No hit names a child.
- `homeric-hymns`: The hymns were read whole: nothing on this in them.

### `birth`

No passage.

Silent:

- `hesiod`: Both poems were read whole: nothing on this in them.
- `iliad`: No hit tells of a birth or a childhood.
- `odyssey`: No hit tells of a birth or a childhood.
- `homeric-hymns`: The hymns were read whole: nothing on this in them.
- `apollodorus`: Only the parents are named (1.2.2).
- `metamorphoses`: No hit.
- `bulfinch`: Every hit was read in context; none tells it.
- `hyginus`: No hit beyond the parents.

### `myth`

49 passages in 8 stories: under "By story" below.

Silent:

- `hesiod`: Both poems were read whole: nothing on this in them.
- `iliad`: No hit tells a story.

### `worship`

- `metamorphoses#b13-583` `13.583–599`: With streaming hair she falls at the knees of Jove. She calls herself the least of the goddesses, with few temples in the world, though at each new…

Silent:

- `hesiod`: Both poems were read whole: nothing on this in them.
- `iliad`: No hit names a cult, a temple, a sacrifice or a prayer.
- `odyssey`: No hit names a cult, a temple, a sacrifice or a prayer.
- `homeric-hymns`: The hymns were read whole: nothing on this in them.
- `apollodorus`: No passage names a cult or a sacrifice.
- `smith`: No article read names a temple, altar or sacrifice of Eos.
- `bulfinch`: Every hit was read in context; none tells it.
- `hyginus`: No hit.

### `festivals`

No passage.

Silent:

- `hesiod`: Both poems were read whole: nothing on this in them.
- `iliad`: No hit names a festival.
- `odyssey`: No hit names a festival.
- `homeric-hymns`: The hymns were read whole: nothing on this in them.
- `apollodorus`: No passage names a feast of hers.
- `metamorphoses`: No hit.
- `smith`: No article read names a festival of Eos.
- `bulfinch`: Every hit was read in context; none tells it.
- `hyginus`: No hit.

### `appearance`

- `hesiod#wd1` `works-and-days 609–611`: The time to cut the grapes is when Orion and Sirius have come into mid-heaven and rosy-fingered Dawn sees Arcturus.
- `iliad#b1-477` `1.475–477`: Dawn is early and rosy-fingered; when she appears, men set sail.
- `iliad#b8-1` `8.1`: Dawn the saffron-robed spreads over the face of all the earth.
- `iliad#b23-226` `23.226–228`: The star of morning goes forth to herald light over the earth; after it saffron-robed Dawn follows and spreads over the sea.
- `odyssey#b2-1` `2.1`: Early Dawn is called the rosy-fingered.
- `homeric-hymns#hm2` `4.325–326`: The gods were gathering on snowy Olympus after the hour of gold-throned Dawn.
- `homeric-hymns#hm5` `31.4–7`: Hyperion wedded Euryphaessa, his own sister, who bore him rosy-armed Eos, rich-tressed Selene and tireless Helios.
- `metamorphoses#b2-112` `2.112–115`: Aurora, who keeps watch in the reddening dawn, opens her purple gates and her halls glowing with roses; the stars flee, and the morning star goes…
- `metamorphoses#b5-440` `5.440–441`: Aurora rises with dewy tresses.
- `metamorphoses#b7-700` `7.700–708`: In the second month of his marriage to Procris, Cephalus is setting nets when the golden goddess of the dawn sees him from the top of Hymettus and…
- `smith#eos-12` `Eos`: At Athens she was shown on the gable of the king's stoa carrying off Cephalus, and so too on the throne of Apollo at Amyclae; at Olympia she was shown…

Silent:

- `apollodorus`: No passage describes her.
- `hyginus`: No hit.

### `variant`

- `homeric-hymns#hm5` `31.4–7`: Hyperion wedded Euryphaessa, his own sister, who bore him rosy-armed Eos, rich-tressed Selene and tireless Helios. Note: Disagrees with Hesiod, Theogony 371–374, where the mother is Theia.
- `apollodorus#a5` `library 1.9.4`: Dawn falls in love with Cephalus, son of Deion and Diomede and husband of Procris, and carries him off. Note: 3.14.3 (volume 2, scan page 95) tells the same of a Cephalus who is a son of Hermes and Herse.
- `apollodorus#a6` `library 3.12.4`: The Dawn snatches away Tithonus, a son of Laomedon, for love, and brings him to Ethiopia, where she bears him two sons, Emathion and Memnon. Note: 3.14.3 (scan page 95) makes a Tithonus the son of Dawn and Cephalus. Hercules slays 'Emathion, son of Tithonus' in passing by Arabia (2.5.11, volume…
- `apollodorus#a7` `library 3.14.3`: Dawn loves Cephalus, a son of Hermes and Herse, carries him off and in Syria bears him a son Tithonus, who had a son Phaethon. Note: It disagrees with 1.9.4 on the parents of Cephalus, and with 3.12.4 on Tithonus, who is there a son of Laomedon and her lover. 'ason' is the stored…
- `apollodorus#l-3-12-3` `library 3.12.3–4`: Laomedon has five sons, Tithonus the first of them named. The Dawn snatches Tithonus away for love and brings him to Ethiopia, where she bears him… Note: Disagrees with 3.14.3, where a Tithonus is the son of Dawn and Cephalus (a7). The end is also a6.
- `edition-notes#fr2-43` `apollodorus-2 p. 43–44`: In the Homeric hymn Dawn obtained immortality for Tithonus from Zeus; in the scholiast on Homer Tithonus himself asked for it and got it from the… Note: Frazer’s note to Library 3.12.4 (apollodorus#a6). The hymn is homeric-hymns#hm3 and #hm4 (5.218–238), where he is only shut away; the scholiast is not…
- `edition-notes#fr2-82b` `apollodorus-2 p. 82`: In Hesiod and Pausanias Phaethon is a son of Cephalus and the Dawn or Day; by another account, which seems more usual, his father was the Sun. Note: Frazer’s note to Library 3.14.3. Disagrees with apollodorus#a7, where Phaethon is a son of Tithonus and grandson of Dawn; hesiod#th4 (986–991) is the…
- `edition-notes#mi-441` `metamorphoses-2 p. 441`: Aurora, goddess of the morning, is the daughter of the Titan Pallas and is therefore called Pallantias and Pallantis. She is the wife of Tithonus. Note: From Miller’s index of names; the words are his. Settles metamorphoses#b9-421 (9.421–422) and #b15-189 (15.189–191), where only the by-names stand.…
- `smith#eos-2` `Eos`: Ovid calls her a daughter of Pallas. Note: Disagrees with eos-1. Refs: Ov. Met. ix. 420, Fast. iv. 372.
- `smith#memnon-2` `Memnon`: In Ovid she asked Zeus for an honour for her son to comfort her. He made birds in two swarms fight over the pyre until some of them fell upon the… Note: Disagrees with the account just before it, in which the birds are his companions, changed by the gods (Serv. ad Aen. i. 755). Refs: Ov. Met. xiii.…
- `smith#cephalus-1` `Cephalus`: By another account Cephalus refused her because he and Procris had promised to be faithful to each other. Eos told him to test his wife first, changed… Note: "The goddess" is Eos. Disagrees with eos-11. Ref: Hygin. Fab. 189.
- `smith#ganymedes-1` `Ganymedes`: By one tradition it was Eos who carried off Ganymedes. Note: "He" is Ganymedes. Disagrees with the usual tale, in which Zeus takes him. Ref: Schol. ad Apollon. Rhod. iii. 115.

### `other`

- `iliad#b20-237` `20.237–238`: Tithonus is a son of Laomedon and a brother of Priam.
- `odyssey#b12-3` `12.3–4`: On the Aeaean isle early Dawn has her dwelling and her dancing-lawns, and there the sun rises.
- `edition-notes#fr2-43b` `apollodorus-2 p. 43`: Priam and Tithonus were both sons of Laomedon; Tzetzes gives them different mothers.
- `smith#memnon-3` `Memnon`: When the Greeks came to know Egypt they took the great statue near Thebes, which gave out a sound like a breaking string when the first rays of the…
- `bulfinch#b26-283b` `26 p. 283–284`: One of two colossal statues on the Nile in Egypt is said to be Memnon's. Ancient writers report that a sound like the snapping of a harp string comes…

## By story

### `cephalus-and-procris`

- `apollodorus#a5` `library 1.9.4`: Dawn falls in love with Cephalus, son of Deion and Diomede and husband of Procris, and carries him off.
- `apollodorus#a7` `library 3.14.3`: Dawn loves Cephalus, a son of Hermes and Herse, carries him off and in Syria bears him a son Tithonus, who had a son Phaethon.
- `apollodorus#l-3-15-1` `library 3.15.1`: Procris is reconciled with Cephalus and goes hunting with him. While she follows game in a thicket, he throws a dart, not knowing that she is there…
- `metamorphoses#b7-700` `7.700–708`: In the second month of his marriage to Procris, Cephalus is setting nets when the golden goddess of the dawn sees him from the top of Hymettus and…
- `metamorphoses#b7-711` `7.711–722`: Angry at his talk of Procris, the goddess sends Cephalus back with the warning that he will wish he had never had her. Aurora helps him in his jealous…
- `metamorphoses#b7-687` `7.687–710`: Cephalus, in tears, tells young Phocus of his wife Procris, whom her father Erechtheus gave him. In the second month of the marriage the golden…
- `metamorphoses#b7-719` `7.719–726`: Cephalus decides to tempt the faith of his wife with gifts. Aurora helps him and changes his form, and so he enters Athens and his own house…
- `metamorphoses#b7-835` `7.835–862`: Procris doubts the tale of his unfaithfulness and hides to see for herself. At dawn Cephalus goes hunting and calls on Aura to soothe him. He hears a…
- `edition-notes#fr2-82` `apollodorus-2 p. 82`: Euripides tells how Dawn once snatched Cephalus up to the gods for love.
- `smith#eos-11` `Eos`: She carried Cephalus off from the top of Mount Hymettus to Syria and had a son by him, Phaeton or Tithonus. Later she gave him back to his wife…
- `smith#cephalus-1` `Cephalus`: By another account Cephalus refused her because he and Procris had promised to be faithful to each other. Eos told him to test his wife first, changed…
- `hyginus#f189a` `fabulae 189 p. 120`: Cephalus and Procris loved each other and had sworn to lie with no one else. When Cephalus went out to hunt at dawn, Aurora, the wife of Tithonus…
- `hyginus#f189b` `fabulae 189 p. 120`: Aurora changed Cephalus into the shape of a stranger and gave him splendid gifts for Procris. He won her with them, and Aurora took the stranger's…
- `hyginus#f189c` `fabulae 189 p. 121`: Reconciled with Cephalus, Procris still feared Aurora. She followed him in the morning to watch him and hid in the bushes; he saw them move, threw the…

### `eos-and-cleitus`

- `odyssey#b15-250` `15.249–251`: Golden-throned Dawn carried off Cleitus, son of Mantius, because of his beauty, so that he might live with the immortals.
- `smith#eos-6` `Eos`: She carried Cleitus, son of Mantius, off to the home of the immortal gods because of his beauty.

### `ganymede`

- `smith#ganymedes-1` `Ganymedes`: By one tradition it was Eos who carried off Ganymedes.

### `gigantomachy`

- `apollodorus#a4` `library 1.6.1`: Zeus forbids the Dawn, the Moon and the Sun to shine while he culls the simple with which Earth wanted to save the giants.

### `memnon`

- `apollodorus#e1` `epitome 5.3`: Memnon, the son of Tithonus and the Dawn, comes to Troy with a great force of Ethiopians against the Greeks, slays many of them, Antilochus among…
- `metamorphoses#b13-576` `13.576–582`: Aurora had helped the Trojans, but has no time to mourn Troy: she has seen her son Memnon fall by the spear of Achilles. The red of the morning sky…
- `metamorphoses#b13-583` `13.583–599`: With streaming hair she falls at the knees of Jove. She calls herself the least of the goddesses, with few temples in the world, though at each new…
- `metamorphoses#b13-600` `13.600–619`: Jove nods. Out of the smoke and ashes of Memnon's pyre a bird forms, and countless sisters with it. They circle the pyre three times, then fight in…
- `metamorphoses#b13-620` `13.620–622`: Aurora still weeps for her son, and her tears are the dew over the whole world.
- `przemiany#b13-629` `13.629–630`: Even today Dawn remembers her son and grieves for him; to this day her tears flow as drops of dew.
- `edition-notes#ew-xxx` `hesiod-hymns p. xxx`: In the lost Aethiopis, Antilochus is slain by Memnon and avenged by Achilles.
- `smith#eos-9` `Eos`: When her son Memnon was going to fight Achilles she asked Hephaestus to give her arms for him. When he was killed her tears fell as morning dew.
- `smith#memnon-1` `Memnon`: She begged Zeus to make her dead son immortal and carried his body from the field. She wept for him every morning, and the dewdrops of the morning are…
- `smith#memnon-2` `Memnon`: In Ovid she asked Zeus for an honour for her son to comfort her. He made birds in two swarms fight over the pyre until some of them fell upon the…
- `bulfinch#b26-283` `26 p. 283`: Achilles killed Memnon before Troy. Aurora, who watched from the sky, sent his brothers the Winds to carry his body to the banks of the river Esepus.…

### `orion`

- `odyssey#b5-121` `5.118–124`: Rosy-fingered Dawn took Orion to herself. The gods begrudged her this, until in Ortygia chaste Artemis killed him with her gentle shafts.
- `odyssey#b5-116` `5.116–124`: Calypso shudders and calls the gods cruel, because they begrudge goddesses a mortal husband. When rosy-fingered Dawn took Orion, the gods begrudged…
- `apollodorus#a3` `library 1.4.4`: Dawn falls in love with Orion, carries him off and brings him to Delos; for Aphrodite causes her to be perpetually in love, because she had bedded…
- `smith#eos-5` `Eos`: She carried off Orion, but the gods were angry with her for it, until Artemis killed him with a gentle arrow. Apollodorus says that she took him to…

### `return-of-odysseus`

- `odyssey#b23-241` `23.241–246`: To lengthen the night for Odysseus and Penelope, Athene holds Dawn back at the streams of Oceanus and does not let her yoke her swift horses. They are…
- `odyssey#b23-347` `23.347–348`: When Odysseus has slept, Athene rouses golden-throned Dawn from Oceanus to bring light to men.
- `odyssey#b23-231` `23.231–246`: Odysseus weeps, holding his wife in his arms, and she cannot let his neck go. Dawn would have risen on their weeping, but Athene holds back the long…
- `odyssey#b23-344` `23.344–348`: When Athene judges that Odysseus has had his fill of love and sleep, she rouses golden-throned Dawn from Oceanus to bring light to men.

### `tithonus`

- `homeric-hymns#hm3` `5.218–224`: Golden-throned Eos carried off Tithonus, who was like the gods, and asked Zeus that he should be deathless and live for ever. Zeus granted it. Queenly…
- `homeric-hymns#hm4` `5.225–238`: While he was young he lived with Eos by the streams of Ocean at the ends of the earth. When his first grey hairs came she kept away from his bed…
- `homeric-hymns#hm-5-191` `5.191–219`: Aphrodite tells Anchises not to fear; he shall have a son, Aeneas. His people have always been most like the gods in beauty. Zeus carried off…
- `apollodorus#a6` `library 3.12.4`: The Dawn snatches away Tithonus, a son of Laomedon, for love, and brings him to Ethiopia, where she bears him two sons, Emathion and Memnon.
- `apollodorus#l-3-12-3` `library 3.12.3–4`: Laomedon has five sons, Tithonus the first of them named. The Dawn snatches Tithonus away for love and brings him to Ethiopia, where she bears him…
- `metamorphoses#b9-421` `9.421–422`: Among the gods who ask for youth to be given back to their favourites, Pallantis laments the old age of her husband.
- `edition-notes#fr2-43` `apollodorus-2 p. 43–44`: In the Homeric hymn Dawn obtained immortality for Tithonus from Zeus; in the scholiast on Homer Tithonus himself asked for it and got it from the…
- `edition-notes#mi-496` `metamorphoses-2 p. 496`: Tithonus, son of Laomedon, is the husband of Aurora and father of Memnon. His wife had gained eternal life for him, but not eternal youth.
- `smith#eos-7` `Eos`: She took Tithonus in the same way, and bore him Emathion and Memnon. She asked Zeus to make him immortal but forgot to ask for eternal youth. While he…
- `smith#eos-8` `Eos`: When he grew old she nursed him, until his voice was gone and his body had dried up. Then she locked it in her chamber, or turned it into a cricket.
- `bulfinch#b26-282a` `26 p. 282`: The goddess of the Dawn, like her sister the Moon, sometimes fell in love with mortals. Her favourite was Tithonus, son of Laomedon, king of Troy. She…
- `bulfinch#b26-282b` `26 p. 282`: When Tithonus's hair was white she left his company, though he still lived in her palace on ambrosial food. When he could no longer use his limbs she…
