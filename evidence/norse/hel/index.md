# Evidence for `norse/hel`

Written by `node tools/evidence/check.ts --index norse/hel` from the evidence files of this folder. Do not edit it: change an evidence file and run the command again.

An overview in three parts: the sources that were harvested; what they have on each topic; and what they have on each story. Under a topic and under a story a passage has one line, in the order of the sources' rank: its name, its address and the opening of what it says, in the Harvester's words. The name is `source#id`: the passage with that id in the file of that source. The whole of what a passage says, its scan pages, its quotes, its note and the forms of its names are in that file, and so is the record of each search.

## Sources

| Rank | Source | File | Harvested | Coverage | Passages | Quotes | Silent on |
|---|---|---|---|---|---|---|---|
| 14 | `poetic-edda` | [poetic-edda.yaml](poetic-edda.yaml) | 2026-12-24 | full | 19 | 24 | `symbols`, `parents`, `siblings`, `consorts`, `children`, `birth`, `worship`, `festivals`, `appearance` |
| 15 | `prose-edda` | [prose-edda.yaml](prose-edda.yaml) | 2026-12-24 | full | 12 | 23 | `names`, `symbols`, `consorts`, `children`, `worship`, `festivals` |
| 17 | `saxo` | [saxo.yaml](saxo.yaml) | 2026-12-24 | full | 1 | 2 | `names`, `domains`, `symbols`, `parents`, `siblings`, `consorts`, `children`, `birth`, `worship`, `festivals`, `appearance` |
| 18 | `heimskringla` | [heimskringla.yaml](heimskringla.yaml) | 2026-12-24 | full | 3 | 5 | `symbols`, `siblings`, `consorts`, `children`, `birth`, `myth`, `worship`, `festivals`, `appearance` |
| 19 | `edition-notes` | [edition-notes.yaml](edition-notes.yaml) | 2026-12-24 | partial | 17 | 31 | `symbols`, `consorts`, `children`, `birth`, `worship`, `festivals` |
| 21 | `bulfinch` | [bulfinch.yaml](bulfinch.yaml) | 2026-12-24 | full | 7 | 14 | `symbols`, `consorts`, `children`, `birth`, `worship`, `festivals` |
| 24 | `juengere-edda` | [juengere-edda.yaml](juengere-edda.yaml) | 2026-12-24 | full | 10 | 17 | `symbols`, `consorts`, `children`, `worship`, `festivals` |

Not read, where the coverage is partial:

- `edition-notes`: In Bellows the general introduction (scan pages 15–37; a search for the name finds nothing there), the footnotes to the poems about heroes beyond the pages with a hit, and the index of names; in the other volumes everything beyond the pages with a hit.

No evidence file here yet, of the sources that cover this pantheon: `edda-lelewel`, `originals`.

Every source above is silent on: `symbols`, `consorts`, `children`, `worship`, `festivals`.

## By topic

### `names`

- `poetic-edda#va43` `vafthruthnismol 43`: The giant Vafthruthnir has come to nine worlds, to Niflhel beneath, the home where dead men dwell.
- `heimskringla#y51` `ynglinga-saga 51`: Thiodolf's verse on King Eystein, who was knocked overboard at sea, says that grim Haele, Lokke's girl, clutched his soul away.
- `edition-notes#be-p80` `poetic-edda p. 80`: Niflhel means "Dark-Hell".
- `edition-notes#be-p196` `poetic-edda p. 196`: Niflhel is the murky dwelling of Hel, goddess of the dead. She is the offspring of Loki and the giantess Angrbotha, as are the wolf Fenrir and…
- `edition-notes#an-p247` `prose-edda p. 247`: Hel is the goddess of death, and the English word "hell" comes from her name.
- `edition-notes#ju-p105` `juengere-edda p. 105`: Neckel explains that the name Hel means on the one hand the goddess of the underworld and on the other the underworld itself, as in the word "Helweg"…
- `edition-notes#la-p231` `heimskringla-1 p. 231`: The daughter of Loke was Hael, who received in the under world those who had not fallen in battle and so were not received by Odin in Valhalla. The…
- `edition-notes#el-p93` `saxo p. 93`: The Proserpine who stands by the wounded Balder in a vision in Saxo is Hela; the translator has kept the Latin name.
- `bulfinch#b38p441` `38 p. 441–442`: Hela, whose name Bulfinch renders as Death, is the third child of Loki. The others are the wolf Fenris and the Midgard serpent. The gods knew that…
- `juengere-edda#sk49` `skaldskaparmal 49`: In a verse on the battle of Högni and Hedin the dead are the guests of 'the wolf's sister'.

Silent:

- `prose-edda`: No by-name is given and the name is not explained.
- `saxo`: The name Hel does not stand in Saxo's text; see the search.

### `domains`

- `poetic-edda#fa21` `fafnismol 21`: Sigurth tells the dying Fafnir that he fights with death, lying where Hel shall have him.
- `poetic-edda#at51` `atlamol-en-gronlenzku 51`: Atli says that of five brothers Hel now has the half, and two lie smitten.
- `prose-edda#g3` `gylfe 3`: The wicked go to Hel after death, and from there to Niflhel, down in the ninth world. The good live with Alfather in Gimle.
- `prose-edda#g4` `gylfe 4`: Long before the earth was made there was Niflheim, with the well Hvergelmer in its midst. Of the rivers that flow from it, Gjoll runs nearest to the…
- `prose-edda#g34b` `gylfe 34`: Alfather cast Hel down into Niflheim and gave her power over nine worlds. She gives a dwelling to all who are sent to her: those who die of sickness…
- `prose-edda#g34c` `gylfe 34`: Hel has a great dwelling there, with very high walls and huge gates. Her hall is called Eljudner. Her table service is called hunger and her knife…
- `prose-edda#g52a` `gylfe 52`: Hermod rode nine nights through deep, dark valleys to the river Gjoll and its bridge, which is covered with gold. The maiden Modgud guards it. She…
- `prose-edda#g52b` `gylfe 52`: Hermod's horse leaped over Hel's gate without touching it. In the hall he saw his brother Balder in the high seat and stayed the night. In the morning…
- `prose-edda#g53` `gylfe 53`: The asas asked the whole world to weep Balder out of Hel. All things wept but a giantess in a cave, Thok. In her verse she says that Hel shall keep…
- `heimskringla#y20` `ynglinga-saga 20`: Thiodolf's verse on the death of King Dyggve says that Loke's daughter wanted a husband of Ingve's race in her house, and therefore snatched Dyggve…
- `heimskringla#y51` `ynglinga-saga 51`: Thiodolf's verse on King Eystein, who was knocked overboard at sea, says that grim Haele, Lokke's girl, clutched his soul away.
- `heimskringla#y52` `ynglinga-saga 52`: Halfdan the Mild died in his bed of sickness. Thiodolf's verse says that the king was called away to Odin's Thing by Haele's summons.
- `edition-notes#be-p17` `poetic-edda p. 16–17`: Voluspo 38–39 describes the dead in the land of the goddess Hel. Nastrond, "Corpse-Strand", is the land of the dead that she rules; the wicked undergo…
- `edition-notes#be-p196` `poetic-edda p. 196`: Niflhel is the murky dwelling of Hel, goddess of the dead. She is the offspring of Loki and the giantess Angrbotha, as are the wolf Fenrir and…
- `edition-notes#be-p551` `poetic-edda p. 551`: The giantess to whom drawn blades give joy in Hamthesmol 17 is presumably Hel, goddess of the dead, but the phrase is doubtful.
- `edition-notes#an-p247` `prose-edda p. 247`: Hel is the goddess of death, and the English word "hell" comes from her name.
- `edition-notes#an-p281` `prose-edda p. 277–281`: Hel is the goddess of death and a daughter of Loke. Eljudner is her hall, Ganglate her man-servant and Ganglot her maid-servant.
- `edition-notes#la-p231` `heimskringla-1 p. 231`: The daughter of Loke was Hael, who received in the under world those who had not fallen in battle and so were not received by Odin in Valhalla. The…
- `bulfinch#b38p442a` `38 p. 442`: Odin cast Hela into Niffleheim and gave her power over nine worlds or regions. Among these she shares out those who are sent to her, all who die of…
- `bulfinch#b38p442b` `38 p. 442`: Her hall is Elvidnir. Hunger is her table, Starvation her knife, Delay her man, Slowness her maid, Precipice her threshold, Care her bed and…
- `bulfinch#b40p456` `40 p. 456`: Alarmed by Baldur's dreams, Odin wished to ask the prophetess Angerbode, a giantess and the mother of Fenris, Hela and the Midgard serpent. She was…
- `bulfinch#b40p458a` `40 p. 458`: Frigga promised her love to whoever would ride to Hel and offer Hela a ransom for Baldur. Hermod rode nine days and nights on Sleipnir through dark…
- `bulfinch#b40p459` `40 p. 459`: Hermod begged Hela to let Baldur ride home. She answered that he should return to life if all things in the world, living and lifeless, wept for him…
- `juengere-edda#gy3` `gylfaginning 3`: Bad people come to Hel, and from there to Nebelhel, at the very bottom in the ninth world.
- `juengere-edda#gy4` `gylfaginning 4`: The last of the rivers from the well Hwergelmir in Nebelheim flows quite near the gate of Hel.
- `juengere-edda#gy34a` `gylfaginning 34`: Hel is the third child of Loki and the giantess Angrboda, after the Fenris wolf and the Midgard serpent. Odin cast her into Nebelheim and gave her…
- `juengere-edda#gy34b` `gylfaginning 34`: Her fences are of wondrous height and her gates mighty. Her hall is Eljudnir, her dish Hunger, her knife Verschmachtung (starving), her servant…
- `juengere-edda#gy49a` `gylfaginning 49`: Hermod the Bold rode the way to Hel to offer her a ransom for Balder. After nine nights in dark valleys he came to the golden bridge over the Gjöll…
- `juengere-edda#gy49b` `gylfaginning 49`: Hel said that it should depend on whether Balder was as much loved as was told. If all things in the world, living and dead, wept for him, he should…
- `juengere-edda#sk5` `skaldskaparmal 5`: Among the names for Balder in poetry is 'dweller in Hel'.

Silent:

- `saxo`: Proserpine is named once and no realm of hers is told of.

### `symbols`

No passage.

Silent:

- `poetic-edda`: No stanza gives the goddess an animal, a plant or an object. The hound and the cock belong to the place.
- `prose-edda`: No animal, plant or object is called her sign. The names of her table, knife and bed are under domains.
- `saxo`: One passage in the whole work; it names none.
- `heimskringla`: The saga was read whole; nothing is told.
- `edition-notes`: No note read gives the goddess an animal, a plant or an object; the dog Garm guards the gates.
- `bulfinch`: Chapters 38–40 were read whole; nothing is called her sign. Her furniture is under domains.
- `juengere-edda`: No animal, plant or object is called her sign.

### `parents`

- `prose-edda#g34a` `gylfe 34`: Hel is a child of Loke and the giantess Angerboda. Her brothers are the Fenris-wolf and the Midgard-serpent, Jormungand. The three grew up in…
- `heimskringla#y20` `ynglinga-saga 20`: Thiodolf's verse on the death of King Dyggve says that Loke's daughter wanted a husband of Ingve's race in her house, and therefore snatched Dyggve…
- `heimskringla#y51` `ynglinga-saga 51`: Thiodolf's verse on King Eystein, who was knocked overboard at sea, says that grim Haele, Lokke's girl, clutched his soul away.
- `edition-notes#be-p17` `poetic-edda p. 16–17`: Voluspo 38–39 describes the dead in the land of the goddess Hel. Nastrond, "Corpse-Strand", is the land of the dead that she rules; the wicked undergo…
- `edition-notes#be-p196` `poetic-edda p. 196`: Niflhel is the murky dwelling of Hel, goddess of the dead. She is the offspring of Loki and the giantess Angrbotha, as are the wolf Fenrir and…
- `edition-notes#an-p281` `prose-edda p. 277–281`: Hel is the goddess of death and a daughter of Loke. Eljudner is her hall, Ganglate her man-servant and Ganglot her maid-servant.
- `edition-notes#la-p231` `heimskringla-1 p. 231`: The daughter of Loke was Hael, who received in the under world those who had not fallen in battle and so were not received by Odin in Valhalla. The…
- `bulfinch#b38p441` `38 p. 441–442`: Hela, whose name Bulfinch renders as Death, is the third child of Loki. The others are the wolf Fenris and the Midgard serpent. The gods knew that…
- `bulfinch#b40p456` `40 p. 456`: Alarmed by Baldur's dreams, Odin wished to ask the prophetess Angerbode, a giantess and the mother of Fenris, Hela and the Midgard serpent. She was…
- `juengere-edda#gy34a` `gylfaginning 34`: Hel is the third child of Loki and the giantess Angrboda, after the Fenris wolf and the Midgard serpent. Odin cast her into Nebelheim and gave her…
- `juengere-edda#sk16` `skaldskaparmal 16`: Loki is called the father of the Fenris wolf, of the Midgard serpent and of Hel.

Silent:

- `poetic-edda`: No stanza names her father or mother; Loki and Angrbotha stand in footnotes only (scan pages 57, 186, 236 and 271).
- `saxo`: One passage in the whole work; it names none.

### `siblings`

- `prose-edda#g34a` `gylfe 34`: Hel is a child of Loke and the giantess Angerboda. Her brothers are the Fenris-wolf and the Midgard-serpent, Jormungand. The three grew up in…
- `edition-notes#be-p17` `poetic-edda p. 16–17`: Voluspo 38–39 describes the dead in the land of the goddess Hel. Nastrond, "Corpse-Strand", is the land of the dead that she rules; the wicked undergo…
- `edition-notes#be-p196` `poetic-edda p. 196`: Niflhel is the murky dwelling of Hel, goddess of the dead. She is the offspring of Loki and the giantess Angrbotha, as are the wolf Fenrir and…
- `bulfinch#b38p441` `38 p. 441–442`: Hela, whose name Bulfinch renders as Death, is the third child of Loki. The others are the wolf Fenris and the Midgard serpent. The gods knew that…
- `juengere-edda#gy34a` `gylfaginning 34`: Hel is the third child of Loki and the giantess Angrboda, after the Fenris wolf and the Midgard serpent. Odin cast her into Nebelheim and gave her…
- `juengere-edda#sk16` `skaldskaparmal 16`: Loki is called the father of the Fenris wolf, of the Midgard serpent and of Hel.
- `juengere-edda#sk49` `skaldskaparmal 49`: In a verse on the battle of Högni and Hedin the dead are the guests of 'the wolf's sister'.

Silent:

- `poetic-edda`: No stanza calls the wolf or the serpent her brother.
- `saxo`: One passage in the whole work; it names none.
- `heimskringla`: The saga was read whole; none is named.

### `consorts`

No passage.

Silent:

- `poetic-edda`: No hit names a husband or lover.
- `prose-edda`: None is named.
- `saxo`: One passage in the whole work. The embrace promised to Balder is his death; no husband is told of.
- `heimskringla`: The saga was read whole. The 'spouse' of y20 is a dead king, in a figure of the poet; no husband is told of.
- `edition-notes`: No note read names a husband or lover.
- `bulfinch`: Chapters 38–40 were read whole; none is named.
- `juengere-edda`: None is named.

### `children`

No passage.

Silent:

- `poetic-edda`: No hit names a child.
- `prose-edda`: None is named.
- `saxo`: One passage in the whole work; it names none.
- `heimskringla`: The saga was read whole; none is named.
- `edition-notes`: No note read names a child.
- `bulfinch`: Chapters 38–40 were read whole; none is named.
- `juengere-edda`: None is named.

### `birth`

- `prose-edda#g34a` `gylfe 34`: Hel is a child of Loke and the giantess Angerboda. Her brothers are the Fenris-wolf and the Midgard-serpent, Jormungand. The three grew up in…
- `juengere-edda#gy34a` `gylfaginning 34`: Hel is the third child of Loki and the giantess Angrboda, after the Fenris wolf and the Midgard serpent. Odin cast her into Nebelheim and gave her…

Silent:

- `poetic-edda`: No hit and no page read tells of her birth or childhood.
- `saxo`: One passage in the whole work; it tells nothing of it.
- `heimskringla`: The saga was read whole; nothing is told.
- `edition-notes`: No note read tells of the birth or childhood.
- `bulfinch`: Chapters 38–40 were read whole; only her parents are named.

### `myth`

31 passages in 5 stories: under "By story" below.

Silent:

- `heimskringla`: The saga was read whole. It tells no story in which she acts.

### `worship`

No passage.

Silent:

- `poetic-edda`: No hit speaks of a sacrifice, a temple or a prayer to her.
- `prose-edda`: No temple, sacrifice or prayer is hers.
- `saxo`: One passage in the whole work; it tells nothing of it.
- `heimskringla`: The saga was read whole. No sacrifice or temple is hers.
- `edition-notes`: No note read speaks of a sacrifice, a temple or a prayer to her.
- `bulfinch`: Chapters 38–40 were read whole; no temple, sacrifice or prayer is hers.
- `juengere-edda`: No temple, sacrifice or prayer is hers.

### `festivals`

No passage.

Silent:

- `poetic-edda`: No hit names a feast of hers.
- `prose-edda`: No feast or date is named.
- `saxo`: One passage in the whole work; it tells nothing of it.
- `heimskringla`: The saga was read whole; none is named.
- `edition-notes`: No note read names a feast.
- `bulfinch`: Chapters 38–40 were read whole; none is named.
- `juengere-edda`: No feast or date is named.

### `appearance`

- `prose-edda#g34d` `gylfe 34`: Hel is half blue and half the colour of flesh, and so she is easily known. Her look is grim.
- `edition-notes#an-p255` `prose-edda p. 255`: In a note on the Norns, a fay of German folk-lore is compared with Hel, the Mistress of the Nether World: she is described as black, or as half dark…
- `bulfinch#b38p442b` `38 p. 442`: Her hall is Elvidnir. Hunger is her table, Starvation her knife, Delay her man, Slowness her maid, Precipice her threshold, Care her bed and…
- `juengere-edda#gy34b` `gylfaginning 34`: Her fences are of wondrous height and her gates mighty. Her hall is Eljudnir, her dish Hunger, her knife Verschmachtung (starving), her servant…

Silent:

- `poetic-edda`: No hit describes how she looks.
- `saxo`: One passage in the whole work; it tells nothing of her looks.
- `heimskringla`: The saga was read whole. 'Grim' (y51) is all that is said.

### `variant`

- `poetic-edda#vo51` `voluspo 51`: From the north a ship sails over the sea with the people of Hel, and Loki stands at the helm. Note: The people of the goddess or of the place; the line leaves it open. Do not rest a statement on it: "people of Hel" is the editor's change, and both…
- `saxo#s3p93` `3 p. 93`: In the night after Balder went wounded into battle, Proserpine stood by him in a vision and promised that he should have her embrace on the morrow.… Note: Saxo writes the Latin name Proserpine. That she stands for Hel is said only by Elton's footnote ('Hela. We have, as often, kept the Latin name'); a…
- `edition-notes#be-p22` `poetic-edda p. 22`: For "people of Hel" in Voluspo 51 the manuscripts have "people of Muspell". Bellows changes it because these came over the bridge Bifrost, while the… Note: The printed text of voluspo 51 disagrees with the manuscripts. A note on p. 93 lets the people of Hel attack Valhall in grimnismol 21, by this same…
- `edition-notes#be-p115` `poetic-edda p. 115`: The line of Skirnismol 27 on the gates of Hel is faulty in both manuscripts and is printed as Hildebrand emended it; the manuscripts' line may be… Note: The place. The printed "gates of Hel" in skirnismol 27 disagrees with the manuscripts: no safe ground for the gates.

### `other`

- `poetic-edda#vo38` `voluspo 38–39`: The wise-woman saw a hall far from the sun on Nastrond, its doors to the north. Venom drops through the smoke-vent, and serpents wind around the…
- `poetic-edda#vo43` `voluspo 43–44`: While Gollinkambi wakes the heroes in Othin's hall, another cock, the rust-red bird at the bars of Hel, crows beneath the earth. Garm howls loud…
- `poetic-edda#va43` `vafthruthnismol 43`: The giant Vafthruthnir has come to nine worlds, to Niflhel beneath, the home where dead men dwell.
- `poetic-edda#gr28` `grimnismol 28`: Gjol, Leipt and other rivers go among men and from there fall to Hel.
- `poetic-edda#gr31` `grimnismol 31`: Three roots run three ways under the ash Yggdrasil: beneath the first lives Hel, beneath the second the frost-giants, beneath the last are the lands…
- `poetic-edda#al14` `alvissmol 14`: Those in the house of hell have a word of their own for the moon, as men, gods, giants, dwarfs and elves have theirs: they call it "The Wheel".
- `poetic-edda#bd2` `baldrs-draumar 2–3`: After Baldr's evil dreams Othin rides Sleipnir down to deep Niflhel. A hound that comes from hell, bloody on its breast, meets him and howls at him…
- `poetic-edda#bd6` `baldrs-draumar 4–7`: By the eastern door Othin raises a wise-woman from her grave. He bids her speak of hell and asks for whom the benches are bright with rings and the…
- `poetic-edda#sv8` `svipdagsmol 8`: Groa's charm for her son: if threatening streams bring danger of death, Horn and Ruth shall turn to Hel and the waters fail before him.
- `poetic-edda#sv41` `svipdagsmol 41`: Svipdag asks what weapon can send the cock Vithofnir to the house of Hel below.
- `poetic-edda#hb1` `helreith-brynhildar 1`: Brynhild was burned on a wagon covered with a rich cloth. It is told that she went in the wagon on Hel-way and passed a house where a giantess lived…
- `prose-edda#g34c` `gylfe 34`: Hel has a great dwelling there, with very high walls and huge gates. Her hall is called Eljudner. Her table service is called hunger and her knife…
- `edition-notes#be-p19` `poetic-edda p. 19`: Garm is the dog who guards the gates of Hel's kingdom, and Gnipahellir, "the Cliff-Cave", is the entrance to the world of the dead. The name of the…
- `edition-notes#be-p187` `poetic-edda p. 187`: The dwellers "in hell" of the Alvissmol are probably those in the world of the dead, though Mogk thinks that the dwarfs may be meant.
- `edition-notes#be-p197` `poetic-edda p. 197`: In Baldrs Draumar the word for "heaven" takes in all the upper worlds, in contrast to hell. To decorate benches and platforms was part of making ready…
- `edition-notes#be-p441` `poetic-edda p. 441`: The gate of Hel's domain closes so fast that it catches anyone who tries to pass through.
- `edition-notes#an-p248` `prose-edda p. 248–249`: The river Gjoll falls into Hel's realm. Over it goes the bridge that Hermod crossed on his way to Hel after Balder's death; it is said to be thatched…
- `edition-notes#an-p255` `prose-edda p. 255`: In a note on the Norns, a fay of German folk-lore is compared with Hel, the Mistress of the Nether World: she is described as black, or as half dark…
- `edition-notes#an-p281` `prose-edda p. 277–281`: Hel is the goddess of death and a daughter of Loke. Eljudner is her hall, Ganglate her man-servant and Ganglot her maid-servant.
- `bulfinch#b38p442b` `38 p. 442`: Her hall is Elvidnir. Hunger is her table, Starvation her knife, Delay her man, Slowness her maid, Precipice her threshold, Care her bed and…
- `juengere-edda#gy34b` `gylfaginning 34`: Her fences are of wondrous height and her gates mighty. Her hall is Eljudnir, her dish Hunger, her knife Verschmachtung (starving), her servant…

## By story

### `children-of-loki`

- `prose-edda#g34a` `gylfe 34`: Hel is a child of Loke and the giantess Angerboda. Her brothers are the Fenris-wolf and the Midgard-serpent, Jormungand. The three grew up in…
- `prose-edda#g34b` `gylfe 34`: Alfather cast Hel down into Niflheim and gave her power over nine worlds. She gives a dwelling to all who are sent to her: those who die of sickness…
- `bulfinch#b38p441` `38 p. 441–442`: Hela, whose name Bulfinch renders as Death, is the third child of Loki. The others are the wolf Fenris and the Midgard serpent. The gods knew that…
- `bulfinch#b38p442a` `38 p. 442`: Odin cast Hela into Niffleheim and gave her power over nine worlds or regions. Among these she shares out those who are sent to her, all who die of…
- `juengere-edda#gy34a` `gylfaginning 34`: Hel is the third child of Loki and the giantess Angrboda, after the Fenris wolf and the Midgard serpent. Odin cast her into Nebelheim and gave her…

### `death-of-baldr`

- `poetic-edda#bd2` `baldrs-draumar 2–3`: After Baldr's evil dreams Othin rides Sleipnir down to deep Niflhel. A hound that comes from hell, bloody on its breast, meets him and howls at him…
- `poetic-edda#bd6` `baldrs-draumar 4–7`: By the eastern door Othin raises a wise-woman from her grave. He bids her speak of hell and asks for whom the benches are bright with rings and the…
- `prose-edda#g50` `gylfe 50`: After Balder's death Frigg asked who would ride the way to Hel, find Balder and offer Hel a ransom to let him go home to Asgard. Hermod took on the…
- `prose-edda#g52a` `gylfe 52`: Hermod rode nine nights through deep, dark valleys to the river Gjoll and its bridge, which is covered with gold. The maiden Modgud guards it. She…
- `prose-edda#g52b` `gylfe 52`: Hermod's horse leaped over Hel's gate without touching it. In the hall he saw his brother Balder in the high seat and stayed the night. In the morning…
- `prose-edda#g53` `gylfe 53`: The asas asked the whole world to weep Balder out of Hel. All things wept but a giantess in a cave, Thok. In her verse she says that Hel shall keep…
- `saxo#s3p93` `3 p. 93`: In the night after Balder went wounded into battle, Proserpine stood by him in a vision and promised that he should have her embrace on the morrow.…
- `edition-notes#an-p248` `prose-edda p. 248–249`: The river Gjoll falls into Hel's realm. Over it goes the bridge that Hermod crossed on his way to Hel after Balder's death; it is said to be thatched…
- `edition-notes#el-p93` `saxo p. 93`: The Proserpine who stands by the wounded Balder in a vision in Saxo is Hela; the translator has kept the Latin name.
- `bulfinch#b40p456` `40 p. 456`: Alarmed by Baldur's dreams, Odin wished to ask the prophetess Angerbode, a giantess and the mother of Fenris, Hela and the Midgard serpent. She was…
- `bulfinch#b40p458a` `40 p. 458`: Frigga promised her love to whoever would ride to Hel and offer Hela a ransom for Baldur. Hermod rode nine days and nights on Sleipnir through dark…
- `bulfinch#b40p459` `40 p. 459`: Hermod begged Hela to let Baldur ride home. She answered that he should return to life if all things in the world, living and lifeless, wept for him…
- `juengere-edda#gy49a` `gylfaginning 49`: Hermod the Bold rode the way to Hel to offer her a ransom for Balder. After nine nights in dark valleys he came to the golden bridge over the Gjöll…
- `juengere-edda#gy49b` `gylfaginning 49`: Hel said that it should depend on whether Balder was as much loved as was told. If all things in the world, living and dead, wept for him, he should…

### `freyr-and-gerd`

- `poetic-edda#sk27` `skirnismol 27`: Skirnir threatens Gerth that she shall sit for ever on the eagle's hill and gaze on the gates of Hel.
- `poetic-edda#sk35` `skirnismol 35`: The giant Hrimgrimnir shall have Gerth in the depth by the doors of Hel.

### `lokis-insults`

- `poetic-edda#lo63` `lokasenna 63`: Thor threatens Loki that the slayer of Hrungnir shall send him to hell, down to the gate of death.

### `ragnarok`

- `poetic-edda#vo43` `voluspo 43–44`: While Gollinkambi wakes the heroes in Othin's hall, another cock, the rust-red bird at the bars of Hel, crows beneath the earth. Garm howls loud…
- `poetic-edda#vo46` `voluspo 46`: When Heimdall blows his horn, all who are on Hel-roads quake in fear.
- `poetic-edda#vo51` `voluspo 51`: From the north a ship sails over the sea with the people of Hel, and Loki stands at the helm.
- `poetic-edda#vo52` `voluspo 52`: When Surt comes from the south, the crags break, the dead throng Hel-way and heaven is cloven.
- `prose-edda#g55` `gylfe 55`: At Ragnarok those who belong to Hel come with Loke to the plain of Vigrid.
- `prose-edda#g58` `gylfe 58`: When the earth has risen again from the sea after Ragnarok, Balder and Hoder come from Hel.
- `edition-notes#be-p22` `poetic-edda p. 22`: For "people of Hel" in Voluspo 51 the manuscripts have "people of Muspell". Bellows changes it because these came over the bridge Bifrost, while the…
- `bulfinch#b40p463` `40 p. 463`: At Ragnarok Loki comes to the battle-field Vigrid with all the followers of Hela.
- `juengere-edda#gy51` `gylfaginning 51`: At Ragnarök all who live in Hel follow Loki to the battle.
