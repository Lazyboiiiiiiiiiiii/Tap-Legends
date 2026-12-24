import React, { useEffect, useMemo, useState } from "react";
import {
  SafeAreaView, View, Text, Pressable, ScrollView, StyleSheet,
  StatusBar, Alert, AppState
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const SAVE_KEY = "tap-legends-save-v1";
const HEROES = [
  { name: "Pixel Knight", icon: "🛡️", dps: 3, cost: 0, rarity: "Common" },
  { name: "Forest Mage", icon: "🧙", dps: 8, cost: 100, rarity: "Common" },
  { name: "Rogue Fox", icon: "🦊", dps: 15, cost: 250, rarity: "Rare" },
  { name: "Iron Guardian", icon: "🤖", dps: 25, cost: 600, rarity: "Rare" },
  { name: "Dragon Rider", icon: "🐉", dps: 45, cost: 1200, rarity: "Epic" },
  { name: "Moon Priestess", icon: "🌙", dps: 70, cost: 2500, rarity: "Epic" },
  { name: "Storm Archer", icon: "🏹", dps: 110, cost: 5000, rarity: "Legendary" },
  { name: "Void Sorcerer", icon: "🔮", dps: 180, cost: 10000, rarity: "Mythic" },
];
const WORLDS = [
  { name: "Emerald Forest", icon: "🌲", enemy: "Forest Slime", boss: "Ancient Treant", color: "#244b3b" },
  { name: "Ashen Volcano", icon: "🌋", enemy: "Magma Imp", boss: "Inferno Dragon", color: "#60352e" },
  { name: "Frozen Kingdom", icon: "❄️", enemy: "Ice Wraith", boss: "Frost Titan", color: "#294963" },
  { name: "Shadow Realm", icon: "🌑", enemy: "Void Spirit", boss: "Shadow King", color: "#41305c" },
  { name: "Sky Citadel", icon: "☁️", enemy: "Storm Harpy", boss: "Thunder Colossus", color: "#394c78" },
];
const DEFAULT = {
  gold: 100, gems: 10, stage: 1, world: 0, kills: 0, attack: 3,
  heroes: [1,0,0,0,0,0,0,0], sword: 0, armor: 0, pet: false,
  potions: 3, energy: 100, shards: 0, dungeonFloor: 1,
  dungeonWins: 0, summons: 0, questClaimed: false, dailyClaimed: false,
  lastSeen: Date.now(), totalAscensions: 0,
};

function enemyHp(stage, world) {
  return Math.floor(30 * Math.pow(1.24, stage - 1) * (stage % 10 === 0 ? 7 : 1) * Math.pow(1.8, world));
}
function enemyReward(stage, world) {
  return Math.floor((8 + stage * 2) * Math.pow(1.2, world));
}
function money(n) { return Math.floor(n).toLocaleString(); }

export default function App() {
  const [game, setGame] = useState(DEFAULT);
  const [tab, setTab] = useState("Battle");
  const [enemyHealth, setEnemyHealth] = useState(enemyHp(1, 0));
  const [notice, setNotice] = useState("Welcome, hero! Your adventure begins.");
  const [loaded, setLoaded] = useState(false);

  const dps = useMemo(() => game.heroes.reduce((sum, count, i) => sum + count * HEROES[i].dps, 0), [game.heroes]);
  const multiplier = 1 + game.shards * 0.15 + game.sword * 0.12 + (game.pet ? 0.2 : 0);
  const totalAttack = Math.max(1, Math.floor((game.attack + dps) * multiplier));
  const maxHp = enemyHp(game.stage, game.world);
  const reward = enemyReward(game.stage, game.world);
  const boss = game.stage % 10 === 0;

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(SAVE_KEY);
        if (raw) {
          const saved = { ...DEFAULT, ...JSON.parse(raw) };
          const elapsed = Math.max(0, Math.min(8 * 60 * 60, Math.floor((Date.now() - (saved.lastSeen || Date.now())) / 1000)));
          const savedDps = saved.heroes.reduce((sum, count, i) => sum + count * HEROES[i].dps, 0);
          const offlineGold = Math.floor(elapsed * savedDps * (1 + saved.shards * .15 + saved.sword * .12 + (saved.pet ? .2 : 0)) * .25);
          setGame({ ...saved, gold: saved.gold + offlineGold, lastSeen: Date.now() });
          setEnemyHealth(enemyHp(saved.stage, saved.world));
          if (offlineGold > 0) setNotice(`Welcome back! Your heroes earned ${money(offlineGold)} gold while away.`);
        }
      } catch (e) { setNotice("A new adventure begins."); }
      setLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const save = async () => {
      try { await AsyncStorage.setItem(SAVE_KEY, JSON.stringify({ ...game, lastSeen: Date.now() })); }
      catch (e) { setNotice("Save failed. Check available device storage."); }
    };
    save();
  }, [game, loaded]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", state => {
      if (state !== "active") {
        setGame(g => ({ ...g, lastSeen: Date.now() }));
      }
    });
    return () => sub.remove();
  }, []);

  function update(patch) { setGame(g => ({ ...g, ...patch })); }
  function winMonster() {
    const nextStage = game.stage + 1;
    const isBoss = game.stage % 10 === 0;
    const earned = reward * (isBoss ? 5 : 1);
    setGame(g => ({
      ...g, gold: g.gold + earned, gems: g.gems + (isBoss ? 5 : 0),
      kills: g.kills + 1, stage: nextStage, energy: Math.min(100, g.energy + 15),
    }));
    setEnemyHealth(enemyHp(nextStage, game.world));
    setNotice(isBoss ? `Boss defeated! +${money(earned)} gold and 5 gems.` : `Monster defeated! +${money(earned)} gold.`);
  }
  function attack(amount) {
    if (enemyHealth <= amount) winMonster();
    else setEnemyHealth(h => h - amount);
  }
  function recruit(i) {
    const cost = Math.floor(HEROES[i].cost * Math.pow(1.7, game.heroes[i]));
    if (game.gold < cost) return;
    setGame(g => ({ ...g, gold: g.gold - cost, heroes: g.heroes.map((n,j) => i === j ? n + 1 : n) }));
    setNotice(`${HEROES[i].name} joined your party!`);
  }
  function upgrade(type) {
    const level = type === "sword" ? game.sword : game.armor;
    const cost = Math.floor((type === "sword" ? 40 : 50) * Math.pow(1.7, level));
    if (game.gold < cost) return;
    setGame(g => type === "sword"
      ? { ...g, gold: g.gold-cost, sword: g.sword+1, attack: g.attack+3 }
      : { ...g, gold: g.gold-cost, armor: g.armor+1 });
    setNotice(type === "sword" ? "Sword upgraded! +3 attack." : "Armor upgraded!");
  }
  function summon() {
    if (game.gems < 5) return;
    const roll = Math.random();
    const pool = roll < .01 ? 7 : roll < .05 ? 6 : roll < .20 ? 4 + Math.floor(Math.random()*2) : roll < .50 ? 2 + Math.floor(Math.random()*2) : Math.floor(Math.random()*2);
    setGame(g => ({ ...g, gems: g.gems-5, summons: g.summons+1, heroes: g.heroes.map((n,i) => i === pool ? n+1 : n) }));
    setNotice(`${HEROES[pool].rarity} summon: ${HEROES[pool].name}!`);
  }
  function useSkill() {
    if (game.energy < 30) return;
    update({ energy: game.energy - 30 });
    attack(totalAttack * 5);
    setNotice("PIXEL BURST!");
  }
  function usePotion() {
    if (game.potions <= 0) return;
    update({ potions: game.potions - 1 });
    attack(totalAttack * 4);
    setNotice("Potion power unleashed!");
  }
  function travel(i) {
    if (i > Math.min(4, Math.floor((game.stage - 1) / 10) + 1)) return;
    setGame(g => ({ ...g, world: i, stage: 1 }));
    setEnemyHealth(enemyHp(1, i));
    setNotice(`Welcome to ${WORLDS[i].name}!`);
    setTab("Battle");
  }
  function enterDungeon() {
    const cost = game.dungeonFloor * 100;
    if (game.gold < cost) return;
    setGame(g => ({ ...g, gold: g.gold-cost, gems: g.gems+3, dungeonFloor: g.dungeonFloor+1, dungeonWins: g.dungeonWins+1 }));
    setNotice("Dungeon cleared! +3 gems and a relic reward.");
  }
  function ascend() {
    if (game.stage < 25) return;
    const earned = Math.max(1, Math.floor(game.stage / 10));
    setGame(g => ({ ...DEFAULT, gems: g.gems, shards: g.shards+earned, totalAscensions: g.totalAscensions+1, lastSeen: Date.now() }));
    setEnemyHealth(enemyHp(1, 0));
    setNotice(`Ascension complete! You earned ${earned} Soul Shards.`);
    setTab("Battle");
  }
  function claimQuest() {
    if (game.kills < 10 || game.questClaimed) return;
    update({ gold: game.gold+300, gems: game.gems+5, questClaimed: true });
    setNotice("Quest complete! +300 gold and 5 gems.");
  }
  function claimDaily() {
    if (game.dailyClaimed) return;
    update({ gold: game.gold+200, gems: game.gems+5, potions: game.potions+2, dailyClaimed: true });
    setNotice("Daily chest claimed!");
  }
  function adoptPet() {
    if (game.gold < 500 || game.pet) return;
    update({ gold: game.gold-500, pet: true });
    setNotice("Pixel Dragon adopted! +20% damage.");
  }

  const Button = ({ title, onPress, disabled=false, tone="blue" }) => (
    <Pressable onPress={onPress} disabled={disabled} style={[styles.button, tone==="red" && styles.red, tone==="green" && styles.green, tone==="purple" && styles.purple, disabled && styles.disabled]}>
      <Text style={styles.buttonText}>{title}</Text>
    </Pressable>
  );
  const Card = ({ children }) => <View style={styles.card}>{children}</View>;
  const Stat = ({ label, value, color="#f4d27e" }) => <View style={styles.stat}><Text style={styles.muted}>{label}</Text><Text style={[styles.statValue,{color}]}>{value}</Text></View>;

  function renderTab() {
    if (tab === "Battle") return (
      <>
        <Card>
          <Text style={styles.sectionTitle}>{WORLDS[game.world].icon} {WORLDS[game.world].name}</Text>
          <View style={[styles.monster,{backgroundColor:WORLDS[game.world].color}]}>
            <Text style={styles.bigEmoji}>{boss ? "🐉" : game.stage % 5 === 0 ? "👹" : "👾"}</Text>
            <Text style={styles.monsterName}>{boss ? WORLDS[game.world].boss : WORLDS[game.world].enemy}</Text>
            <Text style={styles.muted}>Level {game.stage} {boss ? "• BOSS" : "• MONSTER"}</Text>
            <Text style={styles.hpText}>{money(enemyHealth)} / {money(maxHp)} HP</Text>
            <View style={styles.hpTrack}><View style={[styles.hpFill,{width:`${Math.max(0,Math.min(100,enemyHealth/maxHp*100))}%`}]} /></View>
            <Text style={styles.muted}>Reward: {money(reward*(boss?5:1))} gold</Text>
          </View>
          <Button title={`⚔️ ATTACK  •  ${money(totalAttack)} DMG`} tone="red" onPress={() => attack(totalAttack)} />
          <Button title={`✨ PIXEL BURST  •  5× DAMAGE  •  30 ENERGY (${game.energy})`} tone="purple" disabled={game.energy<30} onPress={useSkill} />
          <Button title={`🧪 USE POTION  •  ${game.potions} LEFT`} tone="green" disabled={game.potions<=0} onPress={usePotion} />
          <Text style={styles.notice}>{notice}</Text>
        </Card>
        <View style={styles.row}>
          <Stat label="Party DPS" value={money(dps)} color="#8fe0a6" />
          <Stat label="Multiplier" value={`${multiplier.toFixed(2)}×`} color="#c9a1ff" />
          <Stat label="Monsters" value={money(game.kills)} color="#8bd5ff" />
        </View>
      </>
    );
    if (tab === "Heroes") return (
      <>
        <Text style={styles.sectionTitle}>🦸 HERO GUILD</Text>
        {HEROES.map((h,i) => {
          const cost = Math.floor(h.cost * Math.pow(1.7,game.heroes[i]));
          return <Card key={h.name}>
            <View style={styles.heroRow}><Text style={styles.heroIcon}>{h.icon}</Text><View style={{flex:1}}><Text style={styles.heroName}>{h.name}</Text><Text style={styles.muted}>{h.rarity} • Level {game.heroes[i]} • {h.dps} DPS</Text></View><Text style={styles.goldSmall}>{game.heroes[i] ? "OWNED" : "LOCKED"}</Text></View>
            <Button title={`${game.heroes[i] ? "UPGRADE" : "RECRUIT"}  •  ${money(cost)} G`} disabled={game.gold<cost} onPress={() => recruit(i)} tone="green" />
          </Card>;
        })}
      </>
    );
    if (tab === "Worlds") return WORLDS.map((w,i) => <Card key={w.name}><View style={styles.heroRow}><Text style={styles.heroIcon}>{w.icon}</Text><View style={{flex:1}}><Text style={styles.heroName}>{w.name}</Text><Text style={styles.muted}>World {i+1} • {w.enemy}</Text></View><Text style={styles.goldSmall}>{i===game.world?"CURRENT":i<=Math.floor((game.stage-1)/10)+1?"OPEN":"LOCKED"}</Text></View><Button title="TRAVEL" disabled={i>Math.min(4,Math.floor((game.stage-1)/10)+1)} onPress={() => travel(i)} /></Card>);
    if (tab === "Gear") return <>
      <Card><Text style={styles.sectionTitle}>⚒️ FORGE</Text><Text style={styles.heroName}>⚔️ Pixel Sword • Level {game.sword}</Text><Text style={styles.muted}>+3 attack per upgrade</Text><Button title={`UPGRADE • ${money(Math.floor(40*Math.pow(1.7,game.sword)))} G`} disabled={game.gold<Math.floor(40*Math.pow(1.7,game.sword))} onPress={() => upgrade("sword")} tone="green" /></Card>
      <Card><Text style={styles.heroName}>🛡️ Knight Armor • Level {game.armor}</Text><Text style={styles.muted}>Defensive collection stat</Text><Button title={`UPGRADE • ${money(Math.floor(50*Math.pow(1.7,game.armor)))} G`} disabled={game.gold<Math.floor(50*Math.pow(1.7,game.armor))} onPress={() => upgrade("armor")} tone="green" /></Card>
      <Card><Text style={styles.heroName}>📊 Character stats</Text><Text style={styles.muted}>Base attack: {game.attack}  •  Total attack: {money(totalAttack)}  •  Weapon bonus: +{game.sword*12}%</Text></Card>
    </>;
    if (tab === "Pets") return <Card><Text style={styles.bigEmoji}>🐲</Text><Text style={styles.sectionTitle}>PIXEL DRAGON</Text><Text style={styles.muted}>A loyal companion that increases all damage by 20%.</Text><Text style={styles.heroName}>{game.pet ? "Pet adopted!" : "Cost: 500 gold"}</Text><Button title={game.pet?"EQUIPPED":"ADOPT PET"} disabled={game.pet||game.gold<500} onPress={adoptPet} tone="green" /></Card>;
    if (tab === "Summon") return <Card><Text style={styles.bigEmoji}>🔮</Text><Text style={styles.sectionTitle}>HERO SUMMONING ALTAR</Text><Text style={styles.muted}>Spend 5 gems for a randomized hero. Higher rarity heroes have lower odds.</Text><Text style={styles.heroName}>Summons: {game.summons} • Gems: {game.gems}</Text><Button title="SUMMON HERO • 5 GEMS" disabled={game.gems<5} onPress={summon} tone="purple" /></Card>;
    if (tab === "Dungeon") return <Card><Text style={styles.bigEmoji}>🏰</Text><Text style={styles.sectionTitle}>DUNGEON OF DOOM</Text><Text style={styles.heroName}>Floor {game.dungeonFloor}</Text><Text style={styles.muted}>Entry: {money(game.dungeonFloor*100)} gold • Reward: 3 gems</Text><Button title="ENTER DUNGEON" disabled={game.gold<game.dungeonFloor*100} onPress={enterDungeon} tone="green" /><Text style={styles.muted}>Victories: {game.dungeonWins}</Text></Card>;
    if (tab === "Quests") return <>
      <Card><Text style={styles.sectionTitle}>📜 MONSTER HUNTER</Text><Text style={styles.muted}>Defeat 10 monsters • Progress {Math.min(10,game.kills)}/10</Text><View style={styles.hpTrack}><View style={[styles.hpFill,{backgroundColor:"#6bd49b",width:`${Math.min(100,game.kills*10)}%`}]} /></View><Text style={styles.muted}>Reward: 300 gold + 5 gems</Text><Button title={game.questClaimed?"CLAIMED":"CLAIM QUEST"} disabled={game.kills<10||game.questClaimed} onPress={claimQuest} tone="green" /></Card>
      <Card><Text style={styles.sectionTitle}>🎁 DAILY CHEST</Text><Text style={styles.muted}>200 gold • 5 gems • 2 potions</Text><Button title={game.dailyClaimed?"CLAIMED":"CLAIM DAILY CHEST"} disabled={game.dailyClaimed} onPress={claimDaily} tone="green" /></Card>
    </>;
    return <Card><Text style={styles.bigEmoji}>🌟</Text><Text style={styles.sectionTitle}>SOUL ASCENSION</Text><Text style={styles.heroName}>Soul Shards: {game.shards} • Permanent damage: +{game.shards*15}%</Text><Text style={styles.muted}>Reach stage 25 to reset your run and earn permanent power.</Text><View style={styles.hpTrack}><View style={[styles.hpFill,{backgroundColor:"#c59bff",width:`${Math.min(100,game.stage/25*100)}%`}]} /></View><Text style={styles.muted}>Stage {game.stage}/25 • Ascensions: {game.totalAscensions}</Text><Button title="ASCEND & RESET RUN" tone="purple" disabled={game.stage<25} onPress={() => Alert.alert("Ascend?", "This resets your current run but keeps Soul Shards.", [{text:"Cancel",style:"cancel"},{text:"Ascend",style:"destructive",onPress:ascend}])} /></Card>;
  }

  if (!loaded) return <SafeAreaView style={styles.safe}><Text style={styles.loading}>Loading your realm…</Text></SafeAreaView>;

  const tabs = ["Battle","Heroes","Worlds","Gear","Pets","Summon","Dungeon","Quests","Legacy"];
  const icons = ["⚔️","🦸","🌍","🎒","🐾","🔮","🏰","📜","🌟"];
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#101827" />
      <View style={styles.header}>
        <View><Text style={styles.logo}>TAP LEGENDS</Text><Text style={styles.subtitle}>PIXEL REALMS • v3.0</Text></View>
        <Text style={styles.headerDragon}>🐲</Text>
      </View>
      <View style={styles.statsBar}>
        <Stat label="GOLD" value={money(game.gold)} />
        <Stat label="GEMS" value={`💎 ${game.gems}`} color="#d6a3ff" />
        <Stat label="STAGE" value={game.stage} color="#8bd5ff" />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabs} contentContainerStyle={{gap:8,paddingVertical:8}}>
        {tabs.map((t,i) => <Pressable key={t} onPress={() => setTab(t)} style={[styles.tab,tab===t&&styles.activeTab]}><Text style={styles.tabText}>{icons[i]} {t}</Text></Pressable>)}
      </ScrollView>
      <ScrollView style={styles.content} contentContainerStyle={{paddingBottom:28}}>
        {renderTab()}
        <Text style={styles.footer}>TAP LEGENDS • YOUR PIXEL ADVENTURE</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:{flex:1,backgroundColor:"#101827",paddingTop:8},
  loading:{color:"#fff",textAlign:"center",marginTop:80,fontSize:18},
  header:{paddingHorizontal:18,paddingBottom:12,flexDirection:"row",justifyContent:"space-between",alignItems:"center"},
  logo:{fontSize:25,fontWeight:"900",letterSpacing:1.5,color:"#f5d58c"},
  subtitle:{fontSize:10,letterSpacing:2,color:"#9eb5ca",marginTop:3},
  headerDragon:{fontSize:34},
  statsBar:{flexDirection:"row",gap:8,paddingHorizontal:12,paddingBottom:8},
  stat:{flex:1,backgroundColor:"#26364c",borderRadius:10,padding:10,minWidth:0},
  muted:{color:"#afc1d2",fontSize:12,lineHeight:18},
  statValue:{fontSize:18,fontWeight:"900",color:"#ffd166",marginTop:3},
  tabs:{maxHeight:54,paddingHorizontal:12},
  tab:{paddingHorizontal:13,paddingVertical:10,borderRadius:9,backgroundColor:"#25354a"},
  activeTab:{backgroundColor:"#46668b",borderWidth:1,borderColor:"#a8c8e5"},
  tabText:{color:"#eef5fb",fontSize:12,fontWeight:"800"},
  content:{flex:1,paddingHorizontal:12,paddingTop:8},
  card:{backgroundColor:"#203247",borderRadius:13,padding:14,marginBottom:11,borderWidth:1,borderColor:"#30465e",gap:9},
  sectionTitle:{fontSize:18,fontWeight:"900",color:"#f4d58e",marginBottom:4},
  monster:{borderRadius:12,padding:17,alignItems:"center",gap:7,marginBottom:8},
  bigEmoji:{fontSize:52,textAlign:"center",marginVertical:5},
  monsterName:{fontSize:20,fontWeight:"900",color:"#fff",textAlign:"center"},
  hpText:{fontSize:15,fontWeight:"900",color:"#ffb5b5"},
  hpTrack:{height:12,backgroundColor:"#513a4a",borderRadius:10,overflow:"hidden",width:"100%"},
  hpFill:{height:"100%",backgroundColor:"#f06d7c",borderRadius:10},
  button:{backgroundColor:"#416a91",padding:13,borderRadius:9,alignItems:"center",marginTop:4},
  red:{backgroundColor:"#a94355"},
  green:{backgroundColor:"#28734f"},
  purple:{backgroundColor:"#684c92"},
  disabled:{opacity:.35},
  buttonText:{color:"#fff",fontWeight:"900",fontSize:12,letterSpacing:.4,textAlign:"center"},
  notice:{color:"#f4d58e",fontSize:12,textAlign:"center",marginTop:5},
  row:{flexDirection:"row",gap:8,marginBottom:10},
  heroRow:{flexDirection:"row",alignItems:"center",gap:12},
  heroIcon:{fontSize:33},
  heroName:{fontSize:15,fontWeight:"900",color:"#fff"},
  goldSmall:{fontSize:10,color:"#f4d58e",fontWeight:"900"},
  footer:{textAlign:"center",color:"#71879d",fontSize:10,letterSpacing:1.5,marginTop:16,marginBottom:10},
});
