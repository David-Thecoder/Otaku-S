import {DEMO_QUESTIONS} from '../features/demo/questions';
import {rushCards} from '../features/demo/rush';

// Stable question ids preserve answer order, saved reviews and server scores in either language.
const rows = `
easy-01|Who is the main character of One Piece?|Monkey D. Luffy leads the Straw Hat Pirates.
easy-02|What is Naruto Uzumaki’s dream in Naruto?|Naruto wants to become Hokage and earn his village’s recognition.
easy-03|Which studio made Spirited Away and My Neighbor Totoro?|Both films were made by Studio Ghibli.
easy-04|Who held the title of Pirate King before Luffy in One Piece?|Gol D. Roger reached the end of the Grand Line.
easy-05|Which Dragon Ball Z transformation turns a fighter’s hair blond?|Super Saiyan changes the fighter’s appearance and power.
easy-06|What is Usagi Tsukino’s superhero name?|Usagi transforms into Sailor Moon.
easy-07|What color are the Survey Corps’ capes in Attack on Titan?|The green capes carry the Wings of Freedom emblem.
easy-08|Who is Nezuko’s brother in Demon Slayer?|Tanjiro Kamado sets out to help his sister.
easy-09|What does Naruto love ordering at Ichiraku?|Ramen is Naruto’s favorite meal.
easy-10|Which Quirk does Deku inherit from All Might in My Hero Academia?|One For All is passed from one holder to the next.
easy-11|Which short-video app popularized dance challenges and trending sounds?|TikTok’s short videos helped spread these trends.
easy-12|What kind of animal is Hedwig in Harry Potter?|Hedwig is Harry’s snowy owl.
easy-13|Which Nintendo console has detachable Joy-Con controllers?|The Nintendo Switch can be played handheld or connected to a TV.
easy-14|Which Pokémon is Ash’s closest companion in the animated series?|Pikachu travels with Ash throughout his adventures.
easy-15|Which Sailor Guardian is Rei Hino?|Rei transforms into Sailor Mars.
easy-16|Which cyborg becomes Saitama’s devoted disciple in One Punch Man?|Genos asks Saitama to teach him.
easy-17|Which character appears in the Studio Ghibli logo?|Totoro became the studio’s familiar mascot.
easy-18|Who first reaches Super Saiyan 4 in Dragon Ball GT?|Goku achieves the form before Vegeta.
easy-19|What is Monkey D. Luffy’s dream in One Piece?|Luffy wants to become the Pirate King.
easy-20|What is the lowest regular ninja rank in Naruto?|Genin comes before chunin and jonin.
easy-21|Who leads Iron Town in Princess Mononoke?|Lady Eboshi manages Iron Town and its ironworks.
easy-22|What is Nami’s dream in One Piece?|Nami wants to draw a map of the entire world.
easy-23|What must be cut off to stop a Saiyan’s Great Ape transformation in Dragon Ball Z?|The transformation depends on the Saiyan’s tail.
easy-24|Which Class 1-A student in My Hero Academia has an explosive Quirk and temper?|Katsuki Bakugo produces explosions using his sweat.
easy-25|What is Thor’s hammer called in Marvel stories?|Mjolnir is Thor’s hammer. Stormbreaker is a different weapon.
easy-26|What is Thor and Loki’s home realm called?|Asgard is the realm associated with Marvel’s Norse gods.
easy-27|Which alien species makes up Loki’s army in The Avengers?|The Chitauri invade New York through a portal.
easy-28|Which villain does Emil Blonsky become when he fights Hulk?|Blonsky becomes the Abomination.
easy-29|Which arcade game is mentioned in Tony Stark’s joke about a SHIELD technician in The Avengers?|Tony spots a technician playing Galaga.
easy-30|Which boy helps Tony Stark in Tennessee in Iron Man 3?|Harley Keener helps Tony during his investigation.
easy-31|Which fictional country is ruled by Doctor Doom?|Doctor Doom rules Latveria.
easy-32|Which legendary dragon is associated with Iron Fist’s power?|Iron Fist gains his power through Shou-Lao.
easy-33|Which car becomes a time machine in Back to the Future?|Doc Brown builds his time machine using a DeLorean.
easy-34|Which plumber stars in Super Mario Bros.?|Mario is Nintendo’s famous plumber.
easy-35|Which New York superhero is nicknamed the Web-Slinger?|Spider-Man travels through the city using webs.
easy-36|Which studio distributed the Harry Potter films?|Warner Bros. released the Harry Potter films.
medium-01|Which studio produced the Demon Slayer: Kimetsu no Yaiba anime?|ufotable is the animation studio behind the adaptation.
medium-02|What object does Light Yagami use to kill in Death Note?|The Death Note notebook works through a person’s name and face.
medium-03|Which technique slows almost anything approaching Satoru Gojo in Jujutsu Kaisen?|Infinity prevents ordinary attacks from reaching Gojo.
medium-04|Who is Gon Freecss’s closest friend in Hunter × Hunter?|Killua Zoldyck meets Gon during the Hunter Exam.
medium-05|What did the Elric brothers lose when they tried to revive their mother in Fullmetal Alchemist?|Edward and Alphonse lose parts of their bodies through human transmutation.
medium-06|Which devil fuses with Denji in Chainsaw Man?|Pochita becomes Denji’s heart.
medium-07|What is Yor Forger’s official job in Spy × Family?|Yor works at city hall while hiding her work as an assassin.
medium-08|What is Ichigo Kurosaki’s zanpakuto called in Bleach?|Ichigo’s weapon is Zangetsu.
medium-09|What are manifestations of fighting spirit called in JoJo’s Bizarre Adventure?|Stands become a central part of the series from Part 3.
medium-10|Which composer is closely associated with Final Fantasy’s music?|Nobuo Uematsu composed music for many Final Fantasy games.
medium-11|Which dojutsu did Kakashi receive from Obito in Naruto?|Obito gave Kakashi his Sharingan.
medium-12|What is Link’s legendary sword called in The Legend of Zelda?|The Master Sword is distinct from the smaller Kokiri Sword.
medium-13|Which name is initially given to the fruit that makes Luffy’s body rubbery in One Piece?|The fruit is initially known as the Gum-Gum Fruit.
medium-14|Which Espada holds number 3 in Bleach?|Tier Harribel is the Third Espada.
medium-15|Which false name does Historia Reiss use among the cadets in Attack on Titan?|Historia uses the name Krista Lenz.
medium-16|Who founded the Fairy Tail guild?|Mavis Vermillion is the guild’s first master.
medium-17|What is the headset used to enter Sword Art Online called?|NerveGear connects its users to the game.
medium-18|Which hero works as a double agent within the League of Villains in My Hero Academia?|Hawks infiltrates the villains while working as a hero.
medium-19|In which country does most of Fullmetal Alchemist take place?|The Elric brothers live in Amestris.
medium-20|Who captains the Silver Eagles in Black Clover?|Nozel Silva leads the Silver Eagles.
medium-21|Why is Light’s father Soichiro hospitalized during the Kira investigation in Death Note?|Stress leads to a heart attack.
medium-22|In which country does Joseph Joestar fight Wamuu in JoJo’s Bizarre Adventure?|Their battle takes place in Italy.
medium-23|Which nun does Asta promise to marry in Black Clover?|Asta repeatedly proposes to Sister Lily.
medium-24|Which well takes Kagome to feudal Japan in Inuyasha?|The Bone-Eater’s Well links the two eras.
medium-25|Which monster devours Falin in front of Laios in Delicious in Dungeon?|The party returns to the dungeon to rescue Falin from the red dragon.
medium-26|Which club does Haruhi reluctantly join in Ouran High School Host Club?|Haruhi joins the Host Club after breaking an expensive vase.
medium-27|What is the full name of Mikey’s gang in Tokyo Revengers?|Tokyo Manji Gang is often shortened to Toman.
medium-28|What crime is Rudo falsely accused of in Gachiakuta?|Rudo is accused of murder.
medium-29|Which legendary sannin is called the Pervy Sage in Naruto?|Jiraiya becomes one of Naruto’s teachers.
medium-30|What stops Loki’s scepter from controlling Tony Stark in The Avengers?|The scepter hits the casing of Tony’s arc reactor.
medium-31|Which song plays when Tony arrives at Stark Tower in The Avengers?|The scene uses AC/DC’s Shoot to Thrill.
medium-32|Which program trained Natasha Romanoff to become Black Widow?|The Red Room trains the Widows.
medium-33|What is the Leader’s real name in Marvel stories?|Samuel Sterns becomes the gamma-powered Leader.
medium-34|On which planet does Hulk become a gladiator in Thor: Ragnarok?|Sakaar is ruled by the Grandmaster.
medium-35|Which alien species does Talos lead?|Talos is a Skrull.
medium-36|What aligns the Nine Realms in Thor: The Dark World?|The Convergence brings the realms into alignment.
medium-37|Which of Scott Lang’s former cellmates tells lengthy stories in Ant-Man?|Luis is known for his enthusiastic retellings.
medium-38|Which tribe does M’Baku lead in Black Panther?|M’Baku leads the Jabari tribe.
medium-39|Which Stark AI helps form the basis of Vision?|J.A.R.V.I.S. becomes part of Vision.
medium-40|Which weapon does Thor forge to fight Thanos in Infinity War?|Thor forges Stormbreaker with Eitri’s help.
medium-41|In which New York borough does Peter Parker live with Aunt May?|Peter lives in Queens.
medium-42|Which Washington landmark does Peter rescue his classmates from in Spider-Man: Homecoming?|The rescue takes place at the Washington Monument.
medium-43|What is the Vulture’s real name in Spider-Man: Homecoming?|Adrian Toomes becomes the Vulture.
medium-44|What does E.D.I.T.H. stand for in Spider-Man: Far From Home?|The name means Even Dead, I’m The Hero.
medium-45|What nickname does the European press give Spider-Man in Far From Home?|Peter’s stealth suit earns him the name Night Monkey.
medium-46|Who directed Inception, Interstellar and Oppenheimer?|Christopher Nolan directed all three films.
medium-47|Which instrument does Link use to play time-related songs in Ocarina of Time?|The Ocarina of Time gives the game its name.
medium-48|Who is Thor’s father in Marvel mythology?|Odin is Thor’s father.
hard-01|Which manga artist created Berserk?|Kentaro Miura created Berserk.
hard-02|Which organization fights the Angels in Neon Genesis Evangelion?|NERV operates the Evangelion units.
hard-03|Which household appliance helps send messages into the past in Steins;Gate?|The modified microwave is central to the D-mail experiments.
hard-04|Who is the Japanese surgeon at the center of Naoki Urasawa’s Monster?|Dr. Kenzo Tenma is the story’s protagonist.
hard-05|What is the name of Mob’s con-artist mentor in Mob Psycho 100?|Arataka Reigen runs a spirit-consulting business.
hard-06|Which human hero led Frieren’s original adventuring party?|Himmel led the party alongside Frieren, Heiter and Eisen.
hard-07|What is the enormous pit explored in Made in Abyss called?|The Abyss contains layers of increasingly dangerous environments.
hard-08|Which studio animated Cowboy Bebop?|Sunrise animated the original TV series.
hard-09|What is Spike and Jet’s spaceship called in Cowboy Bebop?|The Bebop is their main ship. Swordfish II is Spike’s smaller craft.
hard-10|Which power does C.C. give Lelouch in Code Geass?|Geass allows Lelouch to issue commands people cannot refuse.
hard-11|What is Goku’s home planet in Dragon Ball?|Goku is a Saiyan from Planet Vegeta.
hard-12|What aura-based power system is used in Hunter × Hunter?|Nen involves controlling one’s life energy.
hard-13|What is Levi’s family name in Attack on Titan?|Levi and Mikasa share the Ackerman surname.
hard-14|Which writer created Death Note with artist Takeshi Obata?|Tsugumi Ohba wrote Death Note.
hard-15|Who ultimately defeats Neferpitou in Hunter × Hunter?|Gon defeats Pitou after making a devastating sacrifice.
hard-16|Approximately how much of humanity does Eren kill in the Rumbling in Attack on Titan?|The story gives the figure as roughly 80 percent.
hard-17|Who turned Gyutaro and Daki into demons in Demon Slayer?|Doma offers them his blood and a chance to become demons.
hard-18|Who is Kazuma Kuwabara in love with in Yu Yu Hakusho?|Kuwabara falls for Yukina.
hard-19|Who accidentally uses the Dragon Balls to turn Goku into a child in Dragon Ball GT?|Pilaf’s wish begins the series’ main adventure.
hard-20|Which numbered kaiju is a major antagonist in Kaiju No. 8?|Kaiju No. 9 repeatedly opposes the Defense Force.
hard-21|Which item in Luffy’s possession begins to burn when Ace is in danger in One Piece?|Ace’s Vivre Card reflects his life force.
hard-22|What do the firefighters do for defeated Infernals in Fire Force?|They offer a prayer to put the Infernal’s soul to rest.
hard-23|Which alchemist is Edward and Alphonse Elric’s father?|Van Hohenheim is their father.
hard-24|Which three daughters of Ymir gave their names to the walls in Attack on Titan?|The walls are named Maria, Rose and Sina.
hard-25|Which Espada breaks Nelliel’s mask and causes her childlike form in Bleach?|Nnoitra attacks Nelliel with help from Szayelaporro.
hard-26|Which smoking captain leads the Black Bulls in Black Clover?|Yami Sukehiro commands the Black Bulls.
hard-27|Who leads the Ten Commandments in The Seven Deadly Sins?|Zeldris commands the group.
hard-28|Where does Akaza pierce Kyojuro Rengoku with his fatal strike in Demon Slayer?|Akaza drives his fist through Rengoku’s abdomen.
hard-29|What symbolic item does Afro seek by challenging Number One in Afro Samurai?|Afro seeks the Number One headband.
hard-30|What is Claw founder Toichiro Suzuki’s ultimate goal in Mob Psycho 100?|Toichiro plans to use psychic powers for world domination.
hard-31|Which object carries the message “Easy revenge!” for Aki in Chainsaw Man?|The Ghost Devil hands Aki a cigarette that recalls Himeno.
hard-32|Who is the Sage of Six Paths in Naruto?|Hagoromo Otsutsuki taught ninshu to connect people.
hard-33|Which fire demon is destined to destroy Asgard in Thor: Ragnarok?|Surtur brings about Asgard’s destruction.
hard-34|Which Canadian superhero team appears in Marvel comics?|Alpha Flight is associated with Canada.
hard-35|Who supplies Doom’s near-divine power in Secret Wars?|Owen Reece, Molecule Man, is central to Doom’s power.
hard-36|What is the name of Luke Cage and Jessica Jones’s daughter?|Their daughter is Danielle Cage.
hard-37|Which human identity does Thor use in classic Marvel comics?|Dr. Donald Blake is Thor’s classic human identity.
hard-38|Who directed the 2021 film Dune?|Denis Villeneuve directed the adaptation.
hard-39|Which item lets you respec in Elden Ring?|A Larval Tear lets you redistribute stats through Rennala.
hard-40|Which civilian identity does the Joker actually confirm in The Dark Knight?|He offers conflicting stories and confirms no civilian identity.
screen-01|What do the children call the parallel dimension in Stranger Things?|The Upside Down mirrors familiar parts of Hawkins.
screen-02|Which coffee shop is the friends’ meeting place in Friends?|Central Perk is home to their familiar orange couch.
screen-03|Which disembodied body part helps Wednesday in the TV series?|Thing is a hand that communicates through gestures.
screen-04|Which Game of Thrones house uses the words “Winter Is Coming”?|House Stark rules the North from Winterfell.
screen-05|In which Spanish city does the first Money Heist robbery take place?|The gang enters the Royal Mint in Madrid.
screen-06|Which subject does Walter White teach in Breaking Bad?|Walter is a high school chemistry teacher.
screen-07|In which city is Michael Scott’s Dunder Mifflin branch in The Office US?|The documentary follows the Scranton branch in Pennsylvania.
screen-08|Which Black Mirror episode depicts people rating everyday interactions?|Nosedive follows Lacie as her social rating falls.
screen-09|Which pill lets Neo discover reality in The Matrix?|Morpheus offers the red pill to reveal the truth.
screen-10|In which fictional country does most of Black Panther take place?|Wakanda conceals its vibranium and advanced technology.
screen-11|What is Ariadne’s role on Cobb’s team in Inception?|Ariadne designs the architecture of the dreams.
screen-12|Which studio made Toy Story, The Incredibles and Coco?|Pixar made all three computer-animated films.
sound-01|Which French duo became known for wearing robot helmets?|Daft Punk used gold and silver robot identities.
sound-02|What are BTS fans collectively called?|ARMY is the name of the BTS fan community.
sound-03|Which artist named a concert tour The Eras Tour?|Taylor Swift’s tour celebrates periods of her discography.
sound-04|Which group includes Jisoo, Jennie, Rosé and Lisa?|The four performers are BLACKPINK.
sound-05|Which album cover shows four musicians on a London zebra crossing?|The Beatles cross the street near Abbey Road Studios.
sound-06|Who created the stage character Ziggy Stardust?|David Bowie performed as Ziggy Stardust.
sound-07|Which band did Freddie Mercury sing with?|Queen’s classic lineup includes Mercury, May, Taylor and Deacon.
sound-08|Which artist starred in the film and created the album Purple Rain?|Prince stars as the Kid and performs with the Revolution.
sound-09|Which virtual band includes singer 2-D and guitarist Noodle?|Gorillaz also includes Murdoc and Russel.
pad-01|Which attack type exploits a pure Fire-type Pokémon’s weakness?|Water moves are super effective against pure Fire types.
pad-02|In which game do you complete lines with falling pieces?|Completed lines disappear in Tetris.
pad-03|Who can sabotage the ship in Among Us?|Impostors use sabotage to disrupt the crewmates.
pad-04|What currency pays for everyday purchases in Animal Crossing?|Bells pay for items and Tom Nook’s loans.
pad-05|Which Mario Kart shell normally targets the racer in first place?|The Spiny Shell travels toward the leader.
pad-06|What is the objective of Turf War in Splatoon?|The team covering the most ground in its ink wins.
pad-07|What is the name of the prince escaping the Underworld in Hades?|Zagreus is the son of Hades.
pad-08|Which underwater city do you explore in the first BioShock?|Rapture is Andrew Ryan’s underwater city.
pad-09|Who is the climber you guide in Celeste?|Madeline climbs Celeste Mountain while facing her doubts.
rush-0|What power does a Fire Flower give Mario in Super Mario Bros.?|The Fire Flower lets Mario throw fireballs.
rush-1|Why does Chihiro agree to work at the bathhouse in Spirited Away?|She needs to remain in the spirit world to save her parents.
rush-2|Who reads the others’ thoughts in the family in Spy × Family?|Anya is telepathic. Bond can glimpse the future.
rush-3|Which material forms a Nether portal’s frame in Minecraft?|Obsidian forms the frame, which is activated with fire.
rush-4|Which sport brings Hinata and Kageyama together in Haikyu!!?|Kageyama’s setting combines with Hinata’s jumping in volleyball.
rush-5|Which move exploits a pure Water-type Pokémon’s weakness?|Thunder is Electric type, which is strong against Water.
rush-6|What does Satsuki give Totoro while waiting for the bus in the rain?|Totoro enjoys the sound of rain on the umbrella.
rush-7|Which fictional universe includes Gotham City and Commissioner Gordon?|Gotham is Batman’s city in the DC universe.
rush-8|How does Edward retain his brother’s soul after the forbidden transmutation in Fullmetal Alchemist?|Edward sacrifices an arm to bind Al’s soul to armor with a blood seal.
rush-9|What happens when you fire another blue portal while both portals are open in Portal?|Only one portal of each color can exist, so the blue one moves.
rush-10|Why is a correct name alone insufficient to kill someone with a common name in Death Note?|The writer must picture the target’s face to avoid harming namesakes.
rush-11|Which family craft symbolizes connections through time in Your Name?|Mitsuha’s grandmother connects braided cords with musubi.
rush-12|Which basic Nen technique conceals presence but lowers defenses in Hunter × Hunter?|Zetsu stops the outward flow of aura.
rush-13|What does the normal Song of Time do in Termina in Majora’s Mask?|The normal song returns Link to the first day.
rush-14|Which nickname describes Kuroko’s role at Teiko in Kuroko’s Basketball?|His lack of presence makes him the Phantom Sixth Man.
rush-15|Why does Ashitaka leave his village after killing the demonic boar in Princess Mononoke?|He seeks a way to lift the curse on his arm.
rush-16|What does Senku mix with nitric acid for the revival fluid in Dr. Stone?|The story gives a mixture with ethanol the fictional ability to undo petrification.
rush-17|Which resource powers both healing and spells in Hollow Knight?|Soul is collected with nail strikes and spent on spells or Focus.
rush-18|Which director made Perfect Blue, Millennium Actress and Paprika?|Satoshi Kon’s films often blur imagination and reality.
rush-19|Which shared pen name do Mashiro and Takagi use in Bakuman?|The fictional manga duo signs its work as Ashirogi Muto.
rush-20|Which band assembled by Yoko Kanno performs Cowboy Bebop’s instrumental opening Tank!?|The Seatbelts were assembled for the jazz-heavy soundtrack.
rush-21|How does Steins;Gate’s Time Leap Machine differ from D-mails?|D-mails send text. Time leaps send memories to an earlier self.
rush-22|Which number is assigned to Tetsuo in Akira?|Tetsuo is Number 41. Akira is Number 28.
rush-23|What persists between loops through the statue link in Outer Wilds?|Memories carry knowledge from one loop to the next.
rush-24|Which JoJo part introduces Stands as the main combat system?|Part 3, Stardust Crusaders, introduces Jotaro and Star Platinum.
rush-25|Which studio founded by former Gainax staff made Kill la Kill and Promare?|Trigger made both works, directed by Hiroyuki Imaishi.
rush-26|Which ending in NieR: Automata offers to sacrifice your save to help other players?|Ending E offers this optional choice after the credits battle.
rush-27|What purifies a Soul Gem by absorbing its corruption in Madoka Magica?|Grief Seeds can absorb impurities from Soul Gems.
`;

const optionEnglish:Record<string,string>={
'Devenir pirate':'Become a pirate','Devenir chef cuisinier':'Become a chef','Devenir Hokage':'Become Hokage','Devenir magicien':'Become a magician',
'Barbe Blanche':'Whitebeard','Le Kaioken':'Kaioken','Le Super Saiyan':'Super Saiyan','Le Genki Dama':'Spirit Bomb','La fusion':'Fusion',
'Verte':'Green','Rouge':'Red','Bleue':'Blue','Violette':'Purple','Jaune':'Yellow',
'Des sushis':'Sushi','Des ramen':'Ramen','Des takoyaki':'Takoyaki','Des onigiris':'Onigiri',
'Un chat':'A cat','Un crapaud':'A toad','Un rat':'A rat','Une chouette':'An owl',
'La Game Boy':'Game Boy','La Nintendo Switch':'Nintendo Switch','La Nintendo 64':'Nintendo 64','La Wii U':'Wii U',
'Dracaufeu':'Charizard','Bulbizarre':'Bulbasaur','Carapuce':'Squirtle','Sailor Vénus':'Sailor Venus','Sailor Mercure':'Sailor Mercury','Sans-Visage':'No-Face',
'Devenir le Roi des Pirates':'Become the Pirate King','Devenir amiral de la Marine':'Become a Marine admiral','Devenir médecin':'Become a doctor',
'Dame Eboshi':'Lady Eboshi','Trouver l’All Blue':'Find the All Blue','Devenir reine d’un royaume':'Become a queen','Dessiner la carte du monde entier':'Draw a map of the entire world','Ouvrir le restaurant du Baratie':'Open the Baratie restaurant',
'La queue':'The tail','Les oreilles':'The ears','Les cheveux':'The hair','Les crocs':'The fangs',
'Les Kree':'The Kree','Les Skrulls':'The Skrulls','Les Xandariens':'The Xandarians','Les Chitauri':'The Chitauri','L’Abomination':'The Abomination','Le Leader':'The Leader','Le Vautour':'The Vulture',
'Sokovie':'Sokovia','Toothless':'Toothless','La Batmobile':'The Batmobile','La Ford Mustang':'The Ford Mustang','La DeLorean':'The DeLorean','La Chevrolet Impala':'The Chevrolet Impala',
'Un carnet':'A notebook','Un téléphone':'A phone','Une montre':'A watch','Un miroir':'A mirror',
'Le Black Flash':'Black Flash','Le Ratio':'Ratio','Le Domaine':'Domain','L’Infini':'Infinity',
'Leur mémoire':'Their memories','Leur fortune':'Their fortune','Une partie de leur corps':'Parts of their bodies','Leur ombre':'Their shadows',
'Institutrice':'Schoolteacher','Infirmière':'Nurse','Journaliste':'Journalist','Employée de mairie':'City hall employee',
'Les Bankai':'Bankai','Les Haki':'Haki','Les Stands':'Stands','Les Nen':'Nen',
'Le Byakugan':'Byakugan','Le Rinnegan':'Rinnegan','Le Tenseigan':'Tenseigan','Le Sharingan':'Sharingan',
'L’Épée de Légende':'Master Sword','L’Épée Kokiri':'Kokiri Sword','La Lame du Crépuscule':'Twilight Blade','Le Sabre des Tempêtes':'Storm Saber',
'Le Mera-Mera':'Flame-Flame Fruit','Le Gum-Gum':'Gum-Gum Fruit','Le Goro-Goro':'Rumble-Rumble Fruit','Le Ope-Ope':'Op-Op Fruit',
'L’AmuSphere':'AmuSphere','Le NerveGear':'NerveGear','Le Neurallink':'Neurallink','Le PlayStick':'PlayStick',
'Un empoisonnement au cyanure':'Cyanide poisoning','Un accident de voiture':'A car accident','Une crise cardiaque due au stress':'A stress-induced heart attack','Une blessure par balle':'A gunshot wound',
'En Égypte':'Egypt','En Italie':'Italy','Au Japon':'Japan','Aux États-Unis':'The United States',
'Sœur Lily':'Sister Lily','Sœur Noelle':'Sister Noelle','Sœur Mimosa':'Sister Mimosa','Sœur Vanessa':'Sister Vanessa',
'Le puits sacré':'The Sacred Well','Le puits de la lune':'The Moon Well','Le puits des esprits':'The Spirit Well','Le puits aux ossements':'The Bone-Eater’s Well',
'Un basilic':'A basilisk','Un kraken':'A kraken','Un dragon rouge':'A red dragon','Un griffon':'A griffin',
'Le club de kendo':'The Kendo Club','Le club d’hôtes':'The Host Club','Le club de cuisine':'The Cooking Club','Le club de théâtre':'The Drama Club',
'Le Valhalla':'Valhalla','Le Moebius':'Moebius','Le Bonten':'Bonten','Le Tokyo Manji-kai':'Tokyo Manji Gang',
'De meurtre':'Murder','De vol à l’étalage':'Shoplifting','D’incendie criminel':'Arson','De trahison envers le ciel':'Treason against the heavens',
'Son armure':'His armor','L’arc reactor':'The arc reactor','Le Tesseract':'The Tesseract','Le gant de Thanos':'Thanos’s gauntlet',
'La Chambre rouge':'The Red Room','Le SHIELD':'SHIELD','Le KGB':'The KGB','Le Ragnarok':'Ragnarok','L’Incursion':'The Incursion','La Convergence':'The Convergence','Le Snap':'The Snap',
'Les Dora Milaje':'The Dora Milaje','Les Jabari':'The Jabari','Les Border Tribe':'The Border Tribe','Les River Tribe':'The River Tribe',
'La Statue de la Liberté':'The Statue of Liberty','L’Empire State Building':'The Empire State Building','Le Washington Monument':'The Washington Monument','Le Golden Gate Bridge':'The Golden Gate Bridge',
'L’Akatsuki':'Akatsuki','La NERV':'NERV','La Brigade Fantôme':'The Phantom Troupe','L’Agence des espions':'The Spy Agency',
'Un grille-pain':'A toaster','Une montre connectée':'A smartwatch','Un micro-ondes':'A microwave','Un lecteur DVD':'A DVD player',
'Le Labyrinthe':'The Labyrinth','L’Abîme':'The Abyss','La Faille':'The Rift','Le Puits':'The Well',
'Le Swordfish II':'Swordfish II','Le Red Tail':'Red Tail','Le Bebop':'Bebop','Le Hammerhead':'Hammerhead',
'Le Geass':'Geass','Le Nen':'Nen','L’Alchimie':'Alchemy','La Terre':'Earth','La planète Vegeta':'Planet Vegeta','Le Reiatsu':'Reiatsu','Le Chakra':'Chakra','Le Haki':'Haki',
'Environ 50 %':'About 50%','Environ 60 %':'About 60%','Environ 80 %':'About 80%','Environ 70 %':'About 70%',
'Le Kaiju n°6':'Kaiju No. 6','Le Kaiju n°10':'Kaiju No. 10','Le Kaiju n°9':'Kaiju No. 9','Le Kaiju n°11':'Kaiju No. 11',
'Son chapeau de paille':'His straw hat','Un bout de sa Vivre Card':'Part of his Vivre Card','Une Den Den Mushi':'A Den Den Mushi','Un Ponéglyphe':'A Poneglyph',
'Ils le congèlent':'They freeze it','Ils le raniment':'They revive it','Ils l’enferment dans le Loop':'They lock it in the Loop','Ils le bénissent':'They offer a prayer',
'Au cœur':'Through the heart','À la tête':'Through the head','À la gorge':'Through the throat','Au ventre':'Through the abdomen',
'Le bandeau de n°1':'The Number One headband','Le bandeau de n°2':'The Number Two headband','Le sabre de son père':'His father’s sword','La carte du trésor':'A treasure map',
'Détruire tous les esprits':'Destroy every spirit','Devenir le plus fort du lycée':'Become the strongest student','La domination du monde':'World domination','Ouvrir une école d’exorcisme':'Open an exorcism school',
'Une flasque':'A flask','Une cigarette':'A cigarette','Un briquet en argent':'A silver lighter','Un œillet blanc':'A white carnation',
'Les Inhumains':'The Inhumans','Larme larvaire':'Larval Tear','Cendre de seigneur':'Lord’s Ash','Rune dorée':'Golden Rune','Fiole cramoisie':'Crimson Flask','Aucune, il change de version':'None, his stories conflict',
'Le Monde à l’envers':'The Upside Down','Le Multivers':'The Multiverse','Le Néant':'The Void','La Zone fantôme':'The Phantom Zone','Le MacLaren’s':'MacLaren’s','Chez Luke':'Luke’s',
'Un pied':'A foot','Une oreille':'An ear','Un œil':'An eye','Une main':'A hand','Barcelone':'Barcelona','Séville':'Seville',
'Les mathématiques':'Mathematics','La physique':'Physics','La chimie':'Chemistry','La biologie':'Biology','La Sokovie':'Sokovia','Le Genosha':'Genosha','Le Wakanda':'Wakanda','La Latvérie':'Latveria',
'Faussaire':'Forger','Extractrice':'Extractor','Chimiste':'Chemist','Architecte':'Architect','Plante':'Grass','Eau':'Water','Glace':'Ice','Insecte':'Bug',
'Les imposteurs':'The impostors','Les ingénieurs':'The engineers','Les scientifiques':'The scientists','Tous les équipiers':'Every crewmate',
'Des rubis':'Rupees','Des anneaux':'Rings','Des étoiles':'Stars','Des clochettes':'Bells',
'La bleue à épines':'The blue Spiny Shell','La rouge':'The Red Shell','La verte':'The Green Shell','La triple verte':'Triple Green Shells',
'Détruire une tour':'Destroy a tower','Encrer le plus de sol':'Cover the most ground with ink','Porter une couronne':'Wear a crown','Ramasser des anneaux':'Collect rings',
'Orphée':'Orpheus','Lancer des boules de feu':'Throw fireballs','Voler':'Fly','Devenir invincible':'Become invincible','Remonter le temps':'Travel back in time',
'Pour devenir sorcière':'To become a witch','Pour acheter un train':'To buy a train','Pour retrouver sa sœur':'To find her sister','Pour sauver ses parents':'To save her parents',
'Diamant':'Diamond','Obsidienne':'Obsidian','Pierre de l’End':'End Stone','Le basket':'Basketball','Le volley-ball':'Volleyball','Le tennis':'Tennis','Le football':'Football',
'Tonnerre':'Thunder','Flammèche':'Ember','Pistolet à O':'Water Gun','Laser Glace':'Ice Beam','Un masque':'A mask','Une lanterne':'A lantern','Un sifflet':'A whistle','Un parapluie':'An umbrella',
'Avec une pierre philosophale':'With a Philosopher’s Stone','Avec un automail':'With automail','Avec un sceau de sang':'With a blood seal','Avec un cercle de sel':'With a circle of salt',
'Un troisième portail apparaît':'A third portal appears','Le portail bleu se déplace':'The blue portal moves','Les deux disparaissent':'Both portals vanish','Les couleurs s’inversent':'The colors swap',
'Il faut visualiser le visage':'The face must be pictured','Il faut connaître l’âge':'The age must be known','Il faut la signature':'A signature is needed','Il faut la date de naissance':'The birth date is needed',
'La poterie':'Pottery','Le théâtre de masques':'Mask theater','La calligraphie':'Calligraphy','Le tressage de cordons':'Cord braiding',
'Le Ren':'Ren','Le Ten':'Ten','Le Hatsu':'Hatsu','Le Zetsu':'Zetsu',
'Il ralentit le temps':'It slows time','Il appelle Epona':'It calls Epona','Il revient au premier jour':'It returns to the first day','Il change la saison':'It changes the season',
'Pivot invincible':'Invincible Center','Sixième homme fantôme':'Phantom Sixth Man','Roi sans couronne':'Uncrowned King','Génie des trois points':'Three-Point Genius',
'Une issue à sa malédiction':'A way to lift his curse','Un nouveau sabre':'A new sword','La capitale impériale':'The imperial capital','Une mine de fer':'An iron mine',
'L’éthanol':'Ethanol','Le mercure':'Mercury','Le sel':'Salt','Le sucre':'Sugar','Les géos':'Geo','L’essence':'Essence','Le minerai pâle':'Pale Ore','L’Âme':'Soul',
'Elle transmet des souvenirs':'It sends memories','Elle déplace un corps':'It moves a body','Elle arrête le temps':'It stops time','Elle détruit les messages':'It destroys messages',
'Le carburant consommé':'Used fuel','Les dégâts du vaisseau':'Ship damage','Les souvenirs':'Memories','Les objets transportés':'Carried items',
'La fin E':'Ending E','La fin A':'Ending A','La fin C':'Ending C','La fin Y':'Ending Y',
'Une carte de Clow':'A Clow Card','Une pierre de lune':'A moonstone','Un fragment de miroir':'A mirror shard','Une Grief Seed':'A Grief Seed',
};

export const questionEnglish:Record<string,string>={};
export const translatedQuestionIds=new Set<string>();
const source=new Map([...DEMO_QUESTIONS,...rushCards].map(q=>[q.id,q]));
for(const row of rows.trim().split('\n')){
 const [id,prompt,explanation]=row.split('|');
 const card=source.get(id);
 if(!card||!prompt||!explanation)throw new Error('Invalid English question '+id);
 translatedQuestionIds.add(id);
 questionEnglish[card.question_text]=prompt;
 questionEnglish[card.explanation]=explanation;
 for(const key of ['option_a','option_b','option_c','option_d'] as const){
  const value=card[key];questionEnglish[value]=optionEnglish[value]??value;
 }
}
