"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// main.ts
var main_exports = {};
__export(main_exports, {
  default: () => DnDBeyondImporterPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");
var DEFAULT_SETTINGS = {
  outputFolder: "Characters",
  includeSpells: true,
  includeEquipment: true,
  includeFeatures: true,
  includeBackstory: true,
  fiveEtoolsEnabled: false,
  fiveEtoolsBaseUrl: "https://5e.tools",
  cobaltSession: ""
};
function modStr(score) {
  const mod = Math.floor((score - 10) / 2);
  return mod >= 0 ? `+${mod}` : `${mod}`;
}
function profBonus(level) {
  return Math.ceil(level / 4) + 1;
}
function getStatValue(stats, overrides, bonuses, id) {
  const base = stats.find((s) => s.id === id)?.value ?? 10;
  const override = overrides.find((s) => s.id === id)?.value;
  if (override != null) return override;
  const bonus = bonuses.filter((b) => b.id === id).reduce((acc, b) => acc + (b.value ?? 0), 0);
  return (base ?? 10) + bonus;
}
function calcHP(char, conScore, totalLevel, allMods) {
  const base = char.baseHitPoints ?? 0;
  const bonus = char.bonusHitPoints ?? 0;
  const override = char.overrideHitPoints;
  const removedHp = char.removedHitPoints ?? 0;
  const temp = char.temporaryHitPoints ?? 0;
  const conMod = Math.floor((conScore - 10) / 2);
  const hpPerLevel = allMods.filter((m) => m.type === "bonus" && m.subType === "hit-points-per-level" && m.value != null).reduce((sum, m) => sum + (m.value ?? 0), 0);
  const flatHp = allMods.filter((m) => m.type === "bonus" && m.subType === "hit-points" && m.value != null).reduce((sum, m) => sum + (m.value ?? 0), 0);
  const max = override != null ? override : base + bonus + conMod * totalLevel + hpPerLevel * totalLevel + flatHp;
  return { max, current: max - removedHp, temp };
}
function calcLevel(classes) {
  return classes.reduce((sum, c) => sum + (c.level ?? 0), 0);
}
function calcAC(char, dexScore, allStats, allMods) {
  const dexMod = Math.floor((dexScore - 10) / 2);
  const conMod = Math.floor(((allStats[3] ?? 10) - 10) / 2);
  const wisMod = Math.floor(((allStats[5] ?? 10) - 10) / 2);
  let bestAC = 10 + dexMod;
  let shieldBonus = 0;
  let wearingArmor = false;
  for (const item of char.inventory ?? []) {
    const def = item.definition;
    if (!def || !item.equipped) continue;
    if (def.armorClass) {
      if (def.armorTypeId === 4) {
        shieldBonus = Math.max(shieldBonus, def.armorClass);
      } else {
        wearingArmor = true;
        const addDex = def.armorTypeId !== 3;
        const maxDex = def.armorTypeId === 2 ? 2 : 999;
        const ac = def.armorClass + (addDex ? Math.min(dexMod, maxDex) : 0);
        if (ac > bestAC) bestAC = ac;
      }
    }
  }
  if (!wearingArmor) {
    for (const m of allMods) {
      if (m.subType === "unarmored-defense-constitution")
        bestAC = Math.max(bestAC, 10 + dexMod + conMod);
      if (m.subType === "unarmored-defense-wisdom")
        bestAC = Math.max(bestAC, 10 + dexMod + wisMod);
    }
  }
  for (const m of allMods) {
    if (m.type === "bonus" && m.subType === "armor-class" && m.value != null)
      bestAC += m.value;
  }
  return bestAC + shieldBonus;
}
function alignmentName(id) {
  const map = {
    1: "Lawful Good",
    2: "Neutral Good",
    3: "Chaotic Good",
    4: "Lawful Neutral",
    5: "True Neutral",
    6: "Chaotic Neutral",
    7: "Lawful Evil",
    8: "Neutral Evil",
    9: "Chaotic Evil"
  };
  return map[id] ?? "Unaligned";
}
function activationTypeName(id) {
  const map = {
    1: "Action",
    2: "No Action",
    3: "Bonus Action",
    4: "Reaction",
    6: "Minute(s)",
    7: "Hour(s)"
  };
  return map[id] ?? "Action";
}
function stripHtml(html) {
  return html.replace(/<table[\s\S]*?<\/table>/gi, "").replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>/gi, "\n\n").replace(/<\/li>/gi, "\n").replace(/<li>/gi, "- ").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&quot;/g, '"').trim();
}
function extractCharacterId(url) {
  const match = url.match(/\/characters\/(\d+)/);
  if (match) return match[1];
  if (/^\d+$/.test(url.trim())) return url.trim();
  return null;
}
var FULL_CASTER_SLOTS = [
  [2, 0, 0, 0, 0, 0, 0, 0, 0],
  [3, 0, 0, 0, 0, 0, 0, 0, 0],
  [4, 2, 0, 0, 0, 0, 0, 0, 0],
  [4, 3, 0, 0, 0, 0, 0, 0, 0],
  [4, 3, 2, 0, 0, 0, 0, 0, 0],
  [4, 3, 3, 0, 0, 0, 0, 0, 0],
  [4, 3, 3, 1, 0, 0, 0, 0, 0],
  [4, 3, 3, 2, 0, 0, 0, 0, 0],
  [4, 3, 3, 3, 1, 0, 0, 0, 0],
  [4, 3, 3, 3, 2, 0, 0, 0, 0],
  [4, 3, 3, 3, 2, 1, 0, 0, 0],
  [4, 3, 3, 3, 2, 1, 0, 0, 0],
  [4, 3, 3, 3, 2, 1, 1, 0, 0],
  [4, 3, 3, 3, 2, 1, 1, 0, 0],
  [4, 3, 3, 3, 2, 1, 1, 1, 0],
  [4, 3, 3, 3, 2, 1, 1, 1, 0],
  [4, 3, 3, 3, 2, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1]
];
var HALF_CASTER_SLOTS = [
  [0, 0, 0, 0, 0],
  [2, 0, 0, 0, 0],
  [3, 0, 0, 0, 0],
  [3, 0, 0, 0, 0],
  [4, 2, 0, 0, 0],
  [4, 2, 0, 0, 0],
  [4, 3, 0, 0, 0],
  [4, 3, 0, 0, 0],
  [4, 3, 2, 0, 0],
  [4, 3, 2, 0, 0],
  [4, 3, 3, 0, 0],
  [4, 3, 3, 0, 0],
  [4, 3, 3, 1, 0],
  [4, 3, 3, 1, 0],
  [4, 3, 3, 2, 0],
  [4, 3, 3, 2, 0],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2]
];
var FULL_CASTER_CLASSES = /* @__PURE__ */ new Set(["Bard", "Cleric", "Druid", "Sorcerer", "Wizard", "Artificer"]);
var HALF_CASTER_CLASSES = /* @__PURE__ */ new Set(["Paladin", "Ranger"]);
function calcSpellSlotMaxes(classes) {
  if (classes.length === 1) {
    const name = classes[0].definition?.name ?? "";
    const lvl = Math.max(0, Math.min(20, classes[0].level ?? 0));
    if (HALF_CASTER_CLASSES.has(name)) return [...HALF_CASTER_SLOTS[lvl - 1] ?? [], 0, 0, 0, 0, 0].slice(0, 9);
    if (FULL_CASTER_CLASSES.has(name)) return FULL_CASTER_SLOTS[lvl - 1] ?? [];
  }
  let combined = 0;
  for (const cls of classes) {
    const name = cls.definition?.name ?? "";
    const lvl = cls.level ?? 0;
    if (FULL_CASTER_CLASSES.has(name)) combined += lvl;
    else if (HALF_CASTER_CLASSES.has(name)) combined += Math.floor(lvl / 2);
  }
  combined = Math.max(0, Math.min(20, combined));
  return combined > 0 ? FULL_CASTER_SLOTS[combined - 1] ?? [] : [];
}
function buildMarkdown(data, settings) {
  const char = data.data;
  if (!char) throw new Error("Unexpected API response structure");
  const classes = char.classes ?? [];
  const totalLevel = calcLevel(classes);
  const pb = profBonus(totalLevel);
  const statSubTypeToId = {
    "strength-score": 1,
    "dexterity-score": 2,
    "constitution-score": 3,
    "intelligence-score": 4,
    "wisdom-score": 5,
    "charisma-score": 6
  };
  const allModifiers = [
    ...char.modifiers?.class ?? [],
    ...char.modifiers?.race ?? [],
    ...char.modifiers?.background ?? [],
    ...char.modifiers?.feat ?? [],
    ...char.modifiers?.item ?? []
  ];
  const modifierStatBonuses = allModifiers.filter((m) => m.type === "bonus" && m.subType in statSubTypeToId && m.value != null).map((m) => ({ id: statSubTypeToId[m.subType], value: m.value }));
  const effectiveBonusStats = [
    ...(char.bonusStats ?? []).filter((s) => s.value != null),
    ...modifierStatBonuses
  ];
  const rawStats = {
    str: getStatValue(char.stats ?? [], char.overrideStats ?? [], effectiveBonusStats, 1),
    dex: getStatValue(char.stats ?? [], char.overrideStats ?? [], effectiveBonusStats, 2),
    con: getStatValue(char.stats ?? [], char.overrideStats ?? [], effectiveBonusStats, 3),
    int: getStatValue(char.stats ?? [], char.overrideStats ?? [], effectiveBonusStats, 4),
    wis: getStatValue(char.stats ?? [], char.overrideStats ?? [], effectiveBonusStats, 5),
    cha: getStatValue(char.stats ?? [], char.overrideStats ?? [], effectiveBonusStats, 6)
  };
  const rawStatsById = { 1: rawStats.str, 2: rawStats.dex, 3: rawStats.con, 4: rawStats.int, 5: rawStats.wis, 6: rawStats.cha };
  const hp = calcHP(char, rawStats.con, totalLevel, allModifiers);
  const ac = calcAC(char, rawStats.dex, rawStatsById, allModifiers);
  const raceName = char.race?.fullName ?? char.race?.baseName ?? "Unknown Race";
  const classString = classes.map((c) => `${c.definition?.name ?? "Unknown"} ${c.level ?? 0}`).join(" / ");
  const background = char.background?.definition?.name ?? "Unknown Background";
  const alignment = char.alignmentId != null ? alignmentName(char.alignmentId) : "Unaligned";
  const tags = ["dnd-character", raceName.toLowerCase().replace(/\s+/g, "-")];
  classes.forEach((c) => {
    const cname = c.definition?.name;
    if (cname) tags.push(cname.toLowerCase());
  });
  let md = `---
name: "${char.name ?? ""}"
race: "${raceName}"
class: "${classString}"
level: ${totalLevel}
background: "${background}"
alignment: "${alignment}"
xp: ${char.currentXp ?? 0}
hp_max: ${hp.max}
hp_current: ${hp.current}
hp_temp: ${hp.temp}
ac: ${ac}
speed: ${char.race?.weightSpeeds?.normal?.walk ?? 30}
fly_speed: ${char.race?.weightSpeeds?.normal?.fly ?? 0}
proficiency_bonus: ${pb}
str: ${rawStats.str}
dex: ${rawStats.dex}
con: ${rawStats.con}
int: ${rawStats.int}
wis: ${rawStats.wis}
cha: ${rawStats.cha}
tags: [${tags.map((t) => `"${t}"`).join(", ")}]
dndbeyond_id: ${char.id}
---

`;
  md += `# ${char.name ?? "Unknown Character"}

`;
  if (char.avatarUrl) md += `![${char.name ?? ""}](${char.avatarUrl})

`;
  md += `> **${classString}** \u2022 ${raceName} \u2022 Level ${totalLevel}
`;
  md += `> *${background} \u2014 ${alignment}*

`;
  md += `\`\`\`dnd-sheet-launcher
charId:${char.id}
\`\`\`

`;
  md += buildHPTrackerWidget(char.id, hp.max, hp.current, hp.temp);
  const ws = char.race?.weightSpeeds?.normal;
  const speedParts = [];
  if (ws?.fly) speedParts.push(`Fly ${ws.fly} ft`);
  if (ws?.swim) speedParts.push(`Swim ${ws.swim} ft`);
  if (ws?.climb) speedParts.push(`Climb ${ws.climb} ft`);
  if (ws?.burrow) speedParts.push(`Burrow ${ws.burrow} ft`);
  const walkSpeed = ws?.walk ?? 30;
  const speedStr = speedParts.length > 0 ? `Walk ${walkSpeed} ft / ${speedParts.join(" / ")}` : `${walkSpeed} ft`;
  const perceptionProf = allModifiers.some(
    (m) => m.type === "proficiency" && m.subType === "perception"
  );
  const passivePerc = 10 + Math.floor((rawStats.wis - 10) / 2) + (perceptionProf ? pb : 0);
  md += `## Core Stats

`;
  md += `| HP | AC | Speed | Initiative | Prof. Bonus | Passive Perc. |
`;
  md += `|:---:|:---:|:---:|:---:|:---:|:---:|
`;
  md += `| ${hp.current} / ${hp.max}${hp.temp > 0 ? ` (+${hp.temp} temp)` : ""} | ${ac} | ${speedStr} | ${modStr(rawStats.dex)} | +${pb} | ${passivePerc} |

`;
  md += `## Ability Scores

`;
  md += `| STR | DEX | CON | INT | WIS | CHA |
`;
  md += `|:---:|:---:|:---:|:---:|:---:|:---:|
`;
  md += `| ${rawStats.str} (${modStr(rawStats.str)}) | ${rawStats.dex} (${modStr(rawStats.dex)}) | ${rawStats.con} (${modStr(rawStats.con)}) | ${rawStats.int} (${modStr(rawStats.int)}) | ${rawStats.wis} (${modStr(rawStats.wis)}) | ${rawStats.cha} (${modStr(rawStats.cha)}) |

`;
  const resourcesSection = buildResources(char, pb);
  if (resourcesSection) md += resourcesSection;
  md += buildSavingThrows(char, rawStats, pb);
  md += buildSkillsSection(char, rawStats, pb);
  md += buildProficiencies(char);
  const curr = char.currencies;
  if (curr) {
    md += `## Currency

`;
    md += `| CP | SP | EP | GP | PP |
`;
    md += `|:---:|:---:|:---:|:---:|:---:|
`;
    md += `| ${curr.cp ?? 0} | ${curr.sp ?? 0} | ${curr.ep ?? 0} | ${curr.gp ?? 0} | ${curr.pp ?? 0} |

`;
  }
  if (settings.includeEquipment && (char.inventory?.length ?? 0) > 0) {
    md += buildEquipment(char.inventory ?? []);
  }
  const actionList = extractActions(char, rawStats, pb);
  if (actionList.length) {
    md += buildActionsSection(actionList);
  }
  if (settings.includeFeatures) {
    md += buildFeatures(char);
  }
  if (settings.includeSpells) {
    const spellSection = buildSpells(char);
    if (spellSection) md += spellSection;
  }
  if (settings.includeBackstory) {
    md += buildBackstory(char);
  }
  md += `## Session Notes

*Add your notes here.*

`;
  md += `---
*Imported from [D&D Beyond](https://www.dndbeyond.com/characters/${char.id}) \u2014 Level ${totalLevel} ${char.name ?? ""}*
`;
  return md;
}
function buildHPTrackerWidget(charId, maxHp, currentHp, tempHp) {
  return `\`\`\`dnd-hp-tracker
charId:${charId}
maxHp:${maxHp}
currentHp:${currentHp}
tempHp:${tempHp}
\`\`\`

`;
}
function buildSavingThrows(char, stats, pb) {
  const statKeys = [
    { key: "str", label: "STR", subType: "strength-saving-throws" },
    { key: "dex", label: "DEX", subType: "dexterity-saving-throws" },
    { key: "con", label: "CON", subType: "constitution-saving-throws" },
    { key: "int", label: "INT", subType: "intelligence-saving-throws" },
    { key: "wis", label: "WIS", subType: "wisdom-saving-throws" },
    { key: "cha", label: "CHA", subType: "charisma-saving-throws" }
  ];
  const allMods = [
    ...char.modifiers?.class ?? [],
    ...char.modifiers?.race ?? [],
    ...char.modifiers?.background ?? [],
    ...char.modifiers?.feat ?? [],
    ...char.modifiers?.item ?? []
  ];
  const cells = statKeys.map(({ key, subType }) => {
    const statVal = stats[key] ?? 10;
    const base = Math.floor((statVal - 10) / 2);
    const isProficient = allMods.some(
      (m) => m.type === "proficiency" && m.subType === subType
    );
    const total = isProficient ? base + pb : base;
    const str = total >= 0 ? `+${total}` : `${total}`;
    return isProficient ? `**${str}** \u2713` : str;
  });
  let md = `## Saving Throws

`;
  md += `| STR | DEX | CON | INT | WIS | CHA |
`;
  md += `|:---:|:---:|:---:|:---:|:---:|:---:|
`;
  md += `| ${cells.join(" | ")} |

`;
  return md;
}
function buildSkillsSection(char, stats, pb) {
  const skillDefs = [
    { name: "Acrobatics", stat: "dex", key: "acrobatics" },
    { name: "Animal Handling", stat: "wis", key: "animal-handling" },
    { name: "Arcana", stat: "int", key: "arcana" },
    { name: "Athletics", stat: "str", key: "athletics" },
    { name: "Deception", stat: "cha", key: "deception" },
    { name: "History", stat: "int", key: "history" },
    { name: "Insight", stat: "wis", key: "insight" },
    { name: "Intimidation", stat: "cha", key: "intimidation" },
    { name: "Investigation", stat: "int", key: "investigation" },
    { name: "Medicine", stat: "wis", key: "medicine" },
    { name: "Nature", stat: "int", key: "nature" },
    { name: "Perception", stat: "wis", key: "perception" },
    { name: "Performance", stat: "cha", key: "performance" },
    { name: "Persuasion", stat: "cha", key: "persuasion" },
    { name: "Religion", stat: "int", key: "religion" },
    { name: "Sleight of Hand", stat: "dex", key: "sleight-of-hand" },
    { name: "Stealth", stat: "dex", key: "stealth" },
    { name: "Survival", stat: "wis", key: "survival" }
  ];
  const allMods = [
    ...char.modifiers?.class ?? [],
    ...char.modifiers?.race ?? [],
    ...char.modifiers?.background ?? [],
    ...char.modifiers?.feat ?? [],
    ...char.modifiers?.item ?? []
  ];
  let md = `## Skills

`;
  md += `| Skill | Stat | Bonus |
`;
  md += `|:---|:---:|:---:|
`;
  for (const skill of skillDefs) {
    const statVal = stats[skill.stat] ?? 10;
    const base = Math.floor((statVal - 10) / 2);
    const expertise = allMods.some(
      (m) => m.type === "expertise" && m.subType === skill.key
    );
    const prof = allMods.some(
      (m) => m.type === "proficiency" && m.subType === skill.key
    );
    let bonus = base;
    if (expertise) bonus += pb * 2;
    else if (prof) bonus += pb;
    const bonusStr = bonus >= 0 ? `+${bonus}` : `${bonus}`;
    const marker = expertise ? " \u2605" : prof ? " \u2713" : "";
    md += `| ${skill.name}${marker} | ${skill.stat.toUpperCase()} | ${bonusStr} |
`;
  }
  md += "\n*\u2713 = Proficient, \u2605 = Expertise*\n\n";
  return md;
}
function buildProficiencies(char) {
  const allMods = [
    ...char.modifiers?.race ?? [],
    ...char.modifiers?.class ?? [],
    ...char.modifiers?.background ?? [],
    ...char.modifiers?.feat ?? [],
    ...char.modifiers?.item ?? []
  ];
  const collect = (filterFn) => [
    ...new Set(
      allMods.filter(filterFn).map((m) => m.friendlySubtypeName ?? m.subType).filter(Boolean)
    )
  ];
  const armors = collect(
    (m) => m.type === "proficiency" && (m.subType ?? "").includes("armor")
  );
  const weapons = collect(
    (m) => m.type === "proficiency" && (m.subType ?? "").includes("weapon")
  );
  const tools = collect(
    (m) => m.type === "proficiency" && (m.subType ?? "").includes("tool")
  );
  const languages = collect((m) => m.type === "language");
  let md = `## Proficiencies

`;
  if (armors.length) md += `**Armor:** ${armors.join(", ")}

`;
  if (weapons.length) md += `**Weapons:** ${weapons.join(", ")}

`;
  if (tools.length) md += `**Tools:** ${tools.join(", ")}

`;
  if (languages.length) md += `**Languages:** ${languages.join(", ")}

`;
  return md;
}
function buildEquipment(inventory) {
  let md = `## Equipment

`;
  md += `| Item | Qty | Equipped | Weight |
`;
  md += `|:---|:---:|:---:|:---:|
`;
  for (const item of inventory) {
    const def = item.definition;
    if (!def) continue;
    const name = def.name ?? "Unknown Item";
    const qty = item.quantity ?? 1;
    const equipped = item.equipped ? "\u2713" : "\u2014";
    const weight = def.weight != null ? `${(def.weight * qty).toFixed(1)} lbs` : "\u2014";
    md += `| ${name} | ${qty} | ${equipped} | ${weight} |
`;
  }
  md += "\n";
  return md;
}
function buildActionsSection(actions) {
  let md = `## Actions & Attacks

`;
  md += `| Name | ATK Bonus | Damage | Range | Notes |
`;
  md += `|:---|:---:|:---|:---:|:---|
`;
  for (const a of actions) {
    const atkStr = a.attackBonus != null ? a.attackBonus >= 0 ? `+${a.attackBonus}` : `${a.attackBonus}` : "\u2014";
    const dmgStr = a.damageDice ? `${a.damageDice}${a.damageBonus !== 0 ? a.damageBonus >= 0 ? `+${a.damageBonus}` : `${a.damageBonus}` : ""}` : a.damageBonus !== 0 ? `${a.damageBonus}` : "\u2014";
    const prefix = a.isSpell ? "\u2728 " : "\u2694\uFE0F ";
    md += `| ${prefix}${a.name} | ${atkStr} | ${dmgStr} | ${a.range} | ${a.notes || "\u2014"} |
`;
  }
  md += "\n";
  return md;
}
function buildFeatures(char) {
  let md = `## Features & Traits

`;
  const raceTraits = char.race?.racialTraits ?? [];
  if (raceTraits.length) {
    md += `### Racial Traits

`;
    for (const trait of raceTraits) {
      const def = trait.definition;
      if (!def) continue;
      md += `**${def.name ?? ""}**
`;
      if (def.description) md += `${stripHtml(def.description)}
`;
      md += "\n";
    }
  }
  const classes = char.classes ?? [];
  if (classes.length) {
    md += `### Class Features

`;
    for (const cls of classes) {
      const classFeatures = cls.classFeatures ?? [];
      for (const feat of classFeatures) {
        const def = feat.definition;
        if (!def) continue;
        md += `**${def.name ?? ""}**
`;
        if (def.description) md += `${stripHtml(def.description)}
`;
        md += "\n";
      }
      const subClassFeatures = cls.subclassDefinition?.classFeatures ?? [];
      for (const feat of subClassFeatures) {
        const def = feat.definition;
        if (!def) continue;
        md += `**${def.name ?? ""}**
`;
        if (def.description) md += `${stripHtml(def.description)}
`;
        md += "\n";
      }
    }
  }
  const bgDef = char.background?.definition;
  if (bgDef?.featureName && bgDef?.featureDescription) {
    md += `### Background Feature

`;
    md += `**${bgDef.featureName}**
`;
    md += `${stripHtml(bgDef.featureDescription)}

`;
  }
  const feats = char.feats ?? [];
  if (feats.length) {
    md += `### Feats

`;
    for (const feat of feats) {
      const def = feat.definition;
      if (!def) continue;
      md += `**${def.name ?? ""}**
`;
      if (def.description) md += `${stripHtml(def.description)}
`;
      md += "\n";
    }
  }
  const t = char.traits;
  if (t) {
    md += `### Character Traits

`;
    if (t.personalityTraits) md += `**Personality:** ${t.personalityTraits}

`;
    if (t.ideals) md += `**Ideals:** ${t.ideals}

`;
    if (t.bonds) md += `**Bonds:** ${t.bonds}

`;
    if (t.flaws) md += `**Flaws:** ${t.flaws}

`;
    if (t.appearance) md += `**Appearance:** ${t.appearance}

`;
  }
  return md;
}
function buildSpells(char) {
  const allSpells = [];
  if (Array.isArray(char.classSpells)) {
    for (const cs of char.classSpells) {
      for (const spell of cs.spells ?? []) allSpells.push(spell);
    }
  }
  for (const src of ["race", "background", "feat", "class", "item"]) {
    for (const spell of char.spells?.[src] ?? []) allSpells.push(spell);
  }
  if (!allSpells.length) return "";
  let md = `## Spells

`;
  const byLevel = /* @__PURE__ */ new Map();
  for (const spell of allSpells) {
    const lvl = spell.definition?.level ?? 0;
    if (!byLevel.has(lvl)) byLevel.set(lvl, []);
    byLevel.get(lvl).push(spell);
  }
  const levelNames = [
    "Cantrips",
    "1st Level",
    "2nd Level",
    "3rd Level",
    "4th Level",
    "5th Level",
    "6th Level",
    "7th Level",
    "8th Level",
    "9th Level"
  ];
  for (const [lvl, spells] of [...byLevel.entries()].sort((a, b) => a[0] - b[0])) {
    md += `### ${levelNames[lvl] ?? `Level ${lvl}`}

`;
    md += `| Spell | School | Cast Time | Range | Conc. | Prepared |
`;
    md += `|:---|:---|:---|:---|:---:|:---:|
`;
    for (const spell of spells) {
      const def = spell.definition;
      if (!def) continue;
      const school = def.school ?? "\u2014";
      const castTime = def.activation?.activationTime != null ? `${def.activation.activationTime} ${activationTypeName(def.activation.activationType ?? 1)}` : "\u2014";
      const range = def.range?.rangeValue != null ? `${def.range.rangeValue} ft` : def.range?.origin ?? "\u2014";
      const conc = def.concentration ? "\u2713" : "\u2014";
      const prepared = spell.prepared ? "\u2713" : "\u2014";
      md += `| **${def.name ?? ""}** | ${school} | ${castTime} | ${range} | ${conc} | ${prepared} |
`;
    }
    md += "\n";
  }
  const spellSlots = char.spellSlots;
  if (spellSlots) {
    const slots = Array.isArray(spellSlots) ? spellSlots : Object.values(spellSlots);
    const slotMaxes = calcSpellSlotMaxes(char.classes ?? []);
    const usefulSlots = slots.filter((s) => {
      const idx = (s.level ?? 1) - 1;
      return (slotMaxes[idx] ?? 0) + (s.available ?? 0) > 0;
    });
    if (usefulSlots.length) {
      md += `### Spell Slots

`;
      md += `| Level | Remaining | Max |
`;
      md += `|:---:|:---:|:---:|
`;
      for (const slot of usefulSlots) {
        const idx = (slot.level ?? 1) - 1;
        const max = (slotMaxes[idx] ?? 0) + (slot.available ?? 0);
        const used = slot.used ?? 0;
        const rem = max - used;
        const remStr = rem === 0 ? `**0** *(depleted)*` : `${rem}`;
        md += `| ${slot.level ?? "?"} | ${remStr} | ${max} |
`;
      }
      md += "\n";
    }
  }
  return md;
}
function buildResources(char, pb) {
  const actionsMap = char.actions;
  if (!actionsMap) return "";
  const resources = [];
  const resetName = (t) => t === 1 ? "Short Rest" : t === 2 ? "Long Rest" : "Daily";
  const sources = ["class", "race", "feat", "background", "item"];
  for (const src of sources) {
    for (const action of actionsMap[src] ?? []) {
      const lu = action.limitedUse;
      if (!lu) continue;
      const max = lu.maxUses > 0 ? lu.maxUses : lu.useProficiencyBonus ? pb : 0;
      if (max === 0) continue;
      resources.push({
        name: action.name ?? "Unknown",
        used: lu.numberUsed ?? 0,
        max,
        reset: resetName(lu.resetType)
      });
    }
  }
  if (!resources.length) return "";
  let md = `## Resources

`;
  md += `| Resource | Remaining | Resets |
`;
  md += `|:---|:---:|:---:|
`;
  for (const r of resources) {
    const rem = r.max - r.used;
    const remStr = rem === 0 ? `**0 / ${r.max}** *(depleted)*` : `${rem} / ${r.max}`;
    md += `| ${r.name} | ${remStr} | ${r.reset} |
`;
  }
  md += "\n";
  return md;
}
function buildBackstory(char) {
  const notes = char.notes;
  if (!notes) return "";
  let md = `## Backstory & Notes

`;
  if (notes.backstory) md += `### Backstory

${stripHtml(notes.backstory)}

`;
  if (notes.personalityTraits)
    md += `**Personality Traits:** ${notes.personalityTraits}

`;
  if (notes.allies) md += `**Allies & Organizations:** ${notes.allies}

`;
  if (notes.enemies) md += `**Enemies:** ${notes.enemies}

`;
  if (notes.otherNotes) md += `**Other Notes:** ${notes.otherNotes}

`;
  return md;
}
function extractActions(char, stats, pb) {
  const actions = [];
  const strMod = Math.floor((stats.str - 10) / 2);
  const dexMod = Math.floor((stats.dex - 10) / 2);
  const allMods = [
    ...char.modifiers?.class ?? [],
    ...char.modifiers?.race ?? [],
    ...char.modifiers?.background ?? [],
    ...char.modifiers?.feat ?? [],
    ...char.modifiers?.item ?? []
  ];
  for (const item of char.inventory ?? []) {
    const def = item.definition;
    if (!def || !item.equipped) continue;
    const hasWeaponBehaviors = Array.isArray(def.weaponBehaviors) && def.weaponBehaviors.length > 0;
    if (def.categoryId !== 1 && !hasWeaponBehaviors) continue;
    const isFinesse = def.properties?.some((p) => p.name === "Finesse") ?? false;
    const isRanged = def.weaponTypeRange === 2;
    const atkMod = isRanged ? dexMod : isFinesse ? Math.max(strMod, dexMod) : strMod;
    const attackBonus = atkMod + pb;
    const dmgDice = def.damage?.diceString ?? null;
    const fixedVal = def.damage?.fixedValue ?? null;
    const dmgBonus = dmgDice != null || fixedVal != null ? atkMod + (fixedVal ?? 0) : 0;
    const rangeVal = def.range?.rangeValue;
    const propNames = (def.properties ?? []).map((p) => p.name ?? "").filter(Boolean);
    const rangeStr = rangeVal ? `${rangeVal} ft` : isRanged ? "Ranged" : "5 ft";
    actions.push({
      name: def.name ?? "Unknown Weapon",
      attackBonus,
      damageDice: dmgDice,
      damageBonus: dmgBonus,
      range: rangeStr,
      notes: propNames.join(", "),
      isSpell: false
    });
  }
  const unarmedDmg = 1 + strMod;
  actions.push({
    name: "Unarmed Strike",
    attackBonus: strMod + pb,
    damageDice: null,
    damageBonus: unarmedDmg,
    range: "5 ft",
    notes: "Bludgeoning",
    isSpell: false
  });
  const actionSources = ["class", "race", "feat", "background", "item"];
  for (const src of actionSources) {
    for (const action of char.actions?.[src] ?? []) {
      const actType = action.activation?.activationType;
      if (actType !== 1 && actType !== 3 && actType !== 4) continue;
      const notes = stripHtml(action.snippet ?? action.description ?? "");
      const dmgDice = action.dice?.diceString ?? null;
      let rangeStr = "\u2014";
      if (action.range?.range != null) {
        rangeStr = `${action.range.range} ft`;
      }
      actions.push({
        name: action.name ?? "Unknown Feature",
        attackBonus: null,
        // Typically these don't use the standard attack bonus logic
        damageDice: dmgDice,
        damageBonus: 0,
        range: rangeStr,
        notes,
        isSpell: false
      });
    }
  }
  const allSpells = [];
  if (Array.isArray(char.classSpells)) {
    for (const cs of char.classSpells) for (const sp of cs.spells ?? []) allSpells.push(sp);
  }
  const spellAttackBonus = Math.floor((stats.int - 10) / 2) + pb;
  for (const spell of allSpells) {
    const def = spell.definition;
    if (!def || (def.level ?? 0) !== 0) continue;
    const actType = def.activation?.activationType;
    if (actType !== 1 && actType !== 3) continue;
    const rangeVal = def.range?.rangeValue;
    actions.push({
      name: def.name ?? "Cantrip",
      attackBonus: spellAttackBonus,
      damageDice: null,
      damageBonus: 0,
      range: rangeVal ? `${rangeVal} ft` : def.range?.origin ?? "\u2014",
      notes: def.school ?? "",
      isSpell: true
    });
  }
  return actions;
}
var DnDBeyondImporterPlugin = class extends import_obsidian.Plugin {
  constructor() {
    super(...arguments);
    this.rollHistory = [];
    /** HP tracking state persisted across sessions. Maps character ID or note path to HP. */
    this.hpTracking = /* @__PURE__ */ new Map();
    /** Per-character cache keyed by DnD Beyond character ID (string). */
    this.charCache = /* @__PURE__ */ new Map();
    /** In-memory session state (replaces sessionStorage): HP widget state, spell slots, equipment, notes. */
    this.sessionState = /* @__PURE__ */ new Map();
  }
  async onload() {
    await this.loadSettings();
    this.addRibbonIcon("sword", "Import D&D Beyond Character", () => {
      new ImportModal(this.app, this).open();
    });
    this.addRibbonIcon("dice", "Dice Roller", () => {
      new DiceRollerModal(this.app, this).open();
    });
    this.addCommand({
      id: "import-dndbeyond-character",
      name: "Import character from D&D Beyond",
      callback: () => {
        new ImportModal(this.app, this).open();
      }
    });
    this.addCommand({
      id: "open-dice-roller",
      name: "Open Dice Roller",
      callback: () => {
        new DiceRollerModal(this.app, this).open();
      }
    });
    this.settingTab = new DnDBeyondSettingTab(this.app, this);
    this.addSettingTab(this.settingTab);
    this.registerMarkdownCodeBlockProcessor("dnd-hp-tracker", (source, el) => {
      const params = {};
      for (const line of source.split("\n")) {
        const [k, v] = line.split(":");
        if (k && v) params[k.trim()] = v.trim();
      }
      const charId = params["charId"] ?? "0";
      const maxHp = parseInt(params["maxHp"] ?? "30", 10);
      const initCur = parseInt(params["currentHp"] ?? String(maxHp), 10);
      const initTmp = parseInt(params["tempHp"] ?? "0", 10);
      const STORE_KEY = `dnd-hp-${charId}`;
      const loadState = () => {
        try {
          const raw = this.sessionState.get(STORE_KEY);
          if (raw) {
            const s = JSON.parse(raw);
            s.max = maxHp;
            return s;
          }
        } catch {
        }
        return { max: maxHp, current: initCur, temp: initTmp, dsS: 0, dsF: 0, log: [] };
      };
      const saveState = (s) => this.sessionState.set(STORE_KEY, JSON.stringify(s));
      let state = loadState();
      const w = el.createEl("div");
      w.style.cssText = "font-family:var(--font-interface,sans-serif);background:var(--background-secondary);border:1px solid var(--background-modifier-border);border-radius:10px;padding:16px 20px;margin:4px 0 16px 0;max-width:500px;";
      const hdr = w.createEl("div");
      hdr.setText("\u2764\uFE0F HP Tracker");
      hdr.style.cssText = "font-size:13px;font-weight:700;letter-spacing:.05em;color:var(--text-muted);text-transform:uppercase;margin-bottom:10px;";
      const barWrap = w.createEl("div");
      barWrap.style.cssText = "position:relative;height:28px;border-radius:6px;overflow:hidden;background:var(--background-modifier-border);margin-bottom:8px;";
      const barFill = barWrap.createEl("div");
      barFill.style.cssText = "height:100%;width:100%;border-radius:6px;transition:width .25s ease,background .25s ease;";
      const barLbl = barWrap.createEl("div");
      barLbl.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.5);pointer-events:none;";
      const tempBadge = w.createEl("div");
      tempBadge.style.cssText = "font-size:12px;color:var(--text-muted);text-align:right;margin-bottom:10px;min-height:16px;";
      const dsSuccessPips = [];
      const dsFailurePips = [];
      const render = () => {
        const pct = Math.max(0, Math.min(100, state.current / state.max * 100));
        barFill.style.width = pct + "%";
        barFill.style.background = pct > 50 ? "#4ade80" : pct > 25 ? "#eab308" : "#ef4444";
        barLbl.textContent = `${state.current} / ${state.max} HP`;
        tempBadge.textContent = state.temp > 0 ? `\u{1F499} +${state.temp} temp HP` : "";
        dsSuccessPips.forEach((p, i) => {
          p.style.background = i < state.dsS ? "#4ade80" : "transparent";
        });
        dsFailurePips.forEach((p, i) => {
          p.style.background = i < state.dsF ? "#ef4444" : "transparent";
        });
        logEl.empty();
        (state.log ?? []).slice(0, 20).forEach((entry) => {
          const row = logEl.createEl("div");
          row.style.cssText = "padding:2px 0;border-bottom:1px solid var(--background-modifier-border);";
          row.setText(entry);
        });
        saveState(state);
      };
      const addLog = (msg) => {
        const t = (/* @__PURE__ */ new Date()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        state.log = state.log ?? [];
        state.log.unshift(`[${t}] ${msg}`);
        if (state.log.length > 20) state.log.length = 20;
      };
      const dmgRow = w.createEl("div");
      dmgRow.style.cssText = "display:flex;gap:6px;margin-bottom:8px;align-items:center;";
      const amtInput = dmgRow.createEl("input");
      amtInput.type = "number";
      amtInput.min = "0";
      amtInput.value = "1";
      amtInput.style.cssText = "width:60px;padding:5px 6px;font-size:14px;border-radius:5px;border:1px solid var(--background-modifier-border);background:var(--background-primary);color:var(--text-normal);text-align:center;";
      const getAmt = () => Math.max(0, parseInt(amtInput.value, 10) || 0);
      const dmgBtn = dmgRow.createEl("button");
      dmgBtn.setText("\u2694\uFE0F Damage");
      dmgBtn.style.cssText = "flex:1;padding:6px 0;border-radius:5px;border:none;background:#ef4444;color:#fff;font-weight:700;font-size:13px;cursor:pointer;";
      dmgBtn.addEventListener("click", () => {
        const n = getAmt();
        const ft = Math.min(state.temp, n);
        state.temp -= ft;
        state.current = Math.max(0, state.current - (n - ft));
        addLog(`\u2694\uFE0F \u2212${n} dmg \u2192 ${state.current} HP`);
        render();
      });
      const healBtn = dmgRow.createEl("button");
      healBtn.setText("\u{1F49A} Heal");
      healBtn.style.cssText = "flex:1;padding:6px 0;border-radius:5px;border:none;background:#4ade80;color:#1a1a1a;font-weight:700;font-size:13px;cursor:pointer;";
      healBtn.addEventListener("click", () => {
        const n = getAmt();
        state.current = Math.min(state.max, state.current + n);
        addLog(`\u{1F49A} +${n} heal \u2192 ${state.current} HP`);
        render();
      });
      const quickRow = w.createEl("div");
      quickRow.style.cssText = "display:flex;gap:4px;margin-bottom:12px;";
      const qBtn = (lbl, d) => {
        const b = quickRow.createEl("button");
        b.setText(lbl);
        b.style.cssText = "flex:1;padding:4px 0;border-radius:4px;border:1px solid var(--background-modifier-border);background:var(--background-primary);color:var(--text-normal);font-size:12px;cursor:pointer;";
        b.addEventListener("click", () => {
          if (d < 0) {
            const ft = Math.min(state.temp, -d);
            state.temp -= ft;
            state.current = Math.max(0, state.current - (-d - ft));
            addLog(`\u2694\uFE0F ${d} \u2192 ${state.current} HP`);
          } else if (d === 0) {
            state.current = state.max;
            addLog(`\u2728 Full rest \u2192 ${state.max} HP`);
          } else {
            state.current = Math.min(state.max, state.current + d);
            addLog(`\u{1F49A} +${d} \u2192 ${state.current} HP`);
          }
          render();
        });
      };
      qBtn("\u221210", -10);
      qBtn("\u22125", -5);
      qBtn("\u22121", -1);
      qBtn("Full", 0);
      qBtn("+1", 1);
      qBtn("+5", 5);
      qBtn("+10", 10);
      const tmpRow = w.createEl("div");
      tmpRow.style.cssText = "display:flex;gap:6px;margin-bottom:12px;align-items:center;";
      const tmpLbl = tmpRow.createEl("span");
      tmpLbl.setText("Temp HP:");
      tmpLbl.style.cssText = "font-size:12px;color:var(--text-muted);white-space:nowrap;";
      const tmpInput = tmpRow.createEl("input");
      tmpInput.type = "number";
      tmpInput.min = "0";
      tmpInput.value = String(state.temp);
      tmpInput.style.cssText = "width:60px;padding:5px 6px;font-size:13px;border-radius:5px;border:1px solid var(--background-modifier-border);background:var(--background-primary);color:var(--text-normal);text-align:center;";
      const setTmpBtn = tmpRow.createEl("button");
      setTmpBtn.setText("Set");
      setTmpBtn.style.cssText = "padding:5px 10px;border-radius:5px;border:1px solid var(--background-modifier-border);background:var(--background-primary);color:var(--text-normal);font-size:12px;cursor:pointer;";
      setTmpBtn.addEventListener("click", () => {
        state.temp = Math.max(0, parseInt(tmpInput.value, 10) || 0);
        addLog(`\u{1F499} Temp HP set to ${state.temp}`);
        render();
      });
      const clrTmpBtn = tmpRow.createEl("button");
      clrTmpBtn.setText("Clear");
      clrTmpBtn.style.cssText = "padding:5px 10px;border-radius:5px;border:1px solid var(--background-modifier-border);background:var(--background-primary);color:var(--text-muted);font-size:12px;cursor:pointer;";
      clrTmpBtn.addEventListener("click", () => {
        state.temp = 0;
        tmpInput.value = "0";
        addLog("\u{1F499} Temp HP cleared");
        render();
      });
      const dsSection = w.createEl("div");
      dsSection.style.cssText = "border-top:1px solid var(--background-modifier-border);padding-top:10px;margin-bottom:10px;";
      const dsTitle = dsSection.createEl("div");
      dsTitle.setText("Death Saves");
      dsTitle.style.cssText = "font-size:12px;color:var(--text-muted);margin-bottom:6px;font-weight:600;";
      const dsRow = dsSection.createEl("div");
      dsRow.style.cssText = "display:flex;gap:16px;align-items:center;";
      const makePips = (color, pips, get, set) => {
        const grp = dsRow.createEl("div");
        grp.style.cssText = "display:flex;align-items:center;gap:6px;";
        for (let i = 1; i <= 3; i++) {
          const p = grp.createEl("button");
          const idx = i;
          p.style.cssText = `width:20px;height:20px;border-radius:50%;border:2px solid ${color};background:transparent;cursor:pointer;transition:background .15s;`;
          p.addEventListener("click", () => {
            set(get() >= idx ? idx - 1 : idx);
            render();
          });
          pips.push(p);
        }
      };
      makePips("#4ade80", dsSuccessPips, () => state.dsS, (n) => {
        state.dsS = n;
      });
      makePips("#ef4444", dsFailurePips, () => state.dsF, (n) => {
        state.dsF = n;
      });
      const dsReset = dsRow.createEl("button");
      dsReset.setText("Reset");
      dsReset.style.cssText = "margin-left:auto;padding:3px 8px;border-radius:4px;border:1px solid var(--background-modifier-border);background:var(--background-primary);color:var(--text-muted);font-size:11px;cursor:pointer;";
      dsReset.addEventListener("click", () => {
        state.dsS = 0;
        state.dsF = 0;
        addLog("\u{1F504} Death saves reset");
        render();
      });
      const logSection = w.createEl("div");
      logSection.style.cssText = "border-top:1px solid var(--background-modifier-border);padding-top:10px;";
      const logHeader = logSection.createEl("div");
      logHeader.style.cssText = "display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;";
      const logTitle = logHeader.createEl("span");
      logTitle.setText("Change Log");
      logTitle.style.cssText = "font-size:12px;color:var(--text-muted);font-weight:600;";
      const clrLog = logHeader.createEl("button");
      clrLog.setText("Clear");
      clrLog.style.cssText = "padding:2px 7px;border-radius:4px;border:1px solid var(--background-modifier-border);background:var(--background-primary);color:var(--text-muted);font-size:11px;cursor:pointer;";
      clrLog.addEventListener("click", () => {
        state.log = [];
        render();
      });
      const logEl = logSection.createEl("div");
      logEl.style.cssText = "max-height:110px;overflow-y:auto;font-size:12px;color:var(--text-muted);";
      render();
    });
    this.registerMarkdownCodeBlockProcessor("dnd-sheet-launcher", (source, el) => {
      const params = {};
      for (const line of source.split("\n")) {
        const [k, v] = line.split(":");
        if (k && v) params[k.trim()] = v.trim();
      }
      const charId = params["charId"] ?? "0";
      const row = el.createEl("div");
      row.style.cssText = "display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:4px;";
      const sheetBtn = row.createEl("button");
      sheetBtn.style.cssText = "display:inline-flex;align-items:center;gap:8px;background:var(--interactive-accent);color:var(--text-on-accent);border:none;border-radius:8px;padding:10px 20px;font-size:14px;font-weight:700;cursor:pointer;transition:opacity .15s;";
      sheetBtn.setText("\u2694\uFE0F Open Interactive Character Sheet");
      sheetBtn.addEventListener("mouseenter", () => {
        sheetBtn.style.opacity = "0.85";
      });
      sheetBtn.addEventListener("mouseleave", () => {
        sheetBtn.style.opacity = "1";
      });
      sheetBtn.addEventListener("click", () => {
        const cached = this.charCache.get(charId);
        if (!cached) {
          new import_obsidian.Notice("Import the character first so the sheet has data to display.", 3e3);
          return;
        }
        new FullCharacterSheetModal(this.app, this, cached.char, cached.stats, cached.pb).open();
      });
      const refreshBtn = row.createEl("button");
      refreshBtn.style.cssText = "display:inline-flex;align-items:center;gap:6px;background:var(--background-secondary);color:var(--text-normal);border:1px solid var(--background-modifier-border);border-radius:8px;padding:10px 16px;font-size:13px;font-weight:600;cursor:pointer;transition:opacity .15s;";
      refreshBtn.setText("\u{1F504} Refresh from D&D Beyond");
      refreshBtn.addEventListener("mouseenter", () => {
        refreshBtn.style.opacity = "0.75";
      });
      refreshBtn.addEventListener("mouseleave", () => {
        refreshBtn.style.opacity = "1";
      });
      refreshBtn.addEventListener("click", async () => {
        refreshBtn.setText("\u23F3 Refreshing\u2026");
        refreshBtn.setAttribute("disabled", "true");
        refreshBtn.style.cursor = "not-allowed";
        try {
          await this.importCharacter(charId);
        } finally {
          refreshBtn.removeAttribute("disabled");
          refreshBtn.style.cursor = "pointer";
          refreshBtn.setText("\u{1F504} Refresh from D&D Beyond");
        }
      });
    });
  }
  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
  // Exchange the CobaltSession cookie for a short-lived JWT required by
  // D&D Beyond's character service API. Returns null and clears the session on auth failure.
  async getCobaltToken() {
    const resp = await (0, import_obsidian.requestUrl)({
      url: "https://auth-service.dndbeyond.com/v1/cobalt-token",
      method: "GET",
      throw: false,
      headers: {
        Accept: "application/json",
        Cookie: `CobaltSession=${this.settings.cobaltSession}`,
        Origin: "https://www.dndbeyond.com",
        Referer: "https://www.dndbeyond.com/"
      }
    });
    if (resp.status === 200) {
      return resp.json?.token ?? null;
    }
    if (resp.status === 401 || resp.status === 403) {
      this.settings.cobaltSession = "";
      await this.saveSettings();
    }
    return null;
  }
  async openLoginWindow() {
    let BrowserWindow;
    try {
      ({ BrowserWindow } = require("@electron/remote"));
    } catch {
      new import_obsidian.Notice("\u274C D&D Beyond login requires Obsidian desktop.");
      return;
    }
    const win = new BrowserWindow({
      width: 900,
      height: 700,
      title: "Log in to D&D Beyond",
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true
      }
    });
    win.webContents.setWindowOpenHandler(() => ({ action: "allow" }));
    win.loadURL("https://www.dndbeyond.com/login");
    const cookies = win.webContents.session.cookies;
    let captured = false;
    const SESSION_COOKIE = "CobaltSession";
    const captureSession = async () => {
      if (captured) return;
      const found = await cookies.get({ name: SESSION_COOKIE });
      if (found.length > 0) {
        captured = true;
        cookies.removeListener("changed", onCookieChanged);
        this.settings.cobaltSession = found[0].value;
        await this.saveSettings();
        new import_obsidian.Notice("\u2705 Logged in to D&D Beyond");
        this.settingTab?.display();
        promptNotice.hide();
        win.close();
      } else {
        new import_obsidian.Notice("\u26A0\uFE0F No session found yet \u2014 finish logging in first.");
      }
    };
    const onCookieChanged = async (_e, cookie, _cause, removed) => {
      if (cookie.name === SESSION_COOKIE && !removed) {
        await captureSession();
      }
    };
    cookies.on("changed", onCookieChanged);
    win.webContents.on("did-navigate", async (_e, url) => {
      if (typeof url === "string" && url.includes("dndbeyond.com") && !url.includes("/login")) {
        await captureSession();
      }
    });
    win.webContents.on("did-create-window", (...args) => {
      const popupWin = args[0];
      popupWin.webContents.on("did-navigate", async (_e, url) => {
        if (typeof url === "string" && (url.includes("dndbeyond.com") || url.includes("gis_transform"))) {
          await captureSession();
        }
      });
      popupWin.on("closed", () => {
        setTimeout(() => captureSession(), 500);
      });
    });
    win.on("closed", () => {
      cookies.removeListener("changed", onCookieChanged);
      promptNotice.hide();
    });
    const fragment = document.createDocumentFragment();
    fragment.createEl("span", { text: "Log in to D&D Beyond, then click \u2192 " });
    const doneBtn = fragment.createEl("button", { text: "Done" });
    doneBtn.style.cssText = "margin-left:6px;cursor:pointer;";
    doneBtn.onclick = () => captureSession();
    const promptNotice = new import_obsidian.Notice(fragment, 0);
  }
  async importCharacter(url) {
    const charId = extractCharacterId(url);
    if (!charId) {
      new import_obsidian.Notice("\u274C Could not extract a character ID from that URL.");
      return;
    }
    new import_obsidian.Notice(`\u23F3 Fetching character ${charId}\u2026`);
    let data;
    try {
      const apiUrl = `https://character-service.dndbeyond.com/character/v5/character/${charId}`;
      const authHeaders = {};
      if (this.settings.cobaltSession) {
        const token = await this.getCobaltToken();
        if (token) {
          authHeaders["Authorization"] = `Bearer ${token}`;
        } else if (!this.settings.cobaltSession) {
          throw new Error("Session expired \u2014 please log in again in Settings");
        }
      }
      const resp = await (0, import_obsidian.requestUrl)({
        url: apiUrl,
        throw: false,
        headers: { Accept: "application/json", ...authHeaders }
      });
      if (resp.status === 401 || resp.status === 403) {
        this.settings.cobaltSession = "";
        await this.saveSettings();
        throw new Error("Session expired \u2014 please log in again in Settings");
      }
      if (resp.status < 200 || resp.status >= 300)
        throw new Error(`HTTP ${resp.status}`);
      data = resp.json;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      new import_obsidian.Notice(`\u274C Failed to fetch character: ${msg}`);
      console.error("[DnD Beyond Importer]", e);
      return;
    }
    let markdown;
    try {
      markdown = buildMarkdown(data, this.settings);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      new import_obsidian.Notice(`\u274C Failed to parse character data: ${msg}`);
      console.error("[DnD Beyond Importer]", e);
      return;
    }
    const charName = data?.data?.name ?? `Character-${charId}`;
    const safeName = charName.replace(/[\\/:*?"<>|]/g, "-");
    const folder = this.settings.outputFolder.trim();
    if (folder && !this.app.vault.getAbstractFileByPath(folder)) {
      await this.app.vault.createFolder(folder);
    }
    const filePath = folder ? `${folder}/${safeName}.md` : `${safeName}.md`;
    const existing = this.app.vault.getAbstractFileByPath(filePath);
    if (existing instanceof import_obsidian.TFile) {
      await this.app.vault.modify(existing, markdown);
      new import_obsidian.Notice(`\u2705 Updated "${safeName}.md"`);
    } else {
      await this.app.vault.create(filePath, markdown);
      new import_obsidian.Notice(`\u2705 Created "${safeName}.md"`);
    }
    if (data.data) {
      const char = data.data;
      const charClasses = char.classes ?? [];
      const charLevel = calcLevel(charClasses);
      const charPb = profBonus(charLevel);
      const charStats = {
        str: getStatValue(char.stats ?? [], char.overrideStats ?? [], char.bonusStats ?? [], 1),
        dex: getStatValue(char.stats ?? [], char.overrideStats ?? [], char.bonusStats ?? [], 2),
        con: getStatValue(char.stats ?? [], char.overrideStats ?? [], char.bonusStats ?? [], 3),
        int: getStatValue(char.stats ?? [], char.overrideStats ?? [], char.bonusStats ?? [], 4),
        wis: getStatValue(char.stats ?? [], char.overrideStats ?? [], char.bonusStats ?? [], 5),
        cha: getStatValue(char.stats ?? [], char.overrideStats ?? [], char.bonusStats ?? [], 6)
      };
      const entry = { char, stats: charStats, pb: charPb };
      this.charCache.set(String(char.id), entry);
    }
    const file = this.app.vault.getAbstractFileByPath(filePath);
    if (file instanceof import_obsidian.TFile) {
      const leaf = this.app.workspace.getLeaf(true);
      await leaf.openFile(file);
    }
  }
};
var ImportModal = class extends import_obsidian.Modal {
  constructor(app, plugin) {
    super(app);
    this.urlValue = "";
    this.plugin = plugin;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h2", { text: "Import D&D Beyond Character" });
    contentEl.createEl("p", {
      text: "Paste the character URL or numeric ID. The character must be set to Public on D&D Beyond.",
      cls: "setting-item-description"
    });
    const input = contentEl.createEl("input", {
      type: "text",
      placeholder: "https://www.dndbeyond.com/characters/137202151/\u2026"
    });
    Object.assign(input.style, {
      width: "100%",
      marginBottom: "12px",
      padding: "6px 8px",
      fontSize: "14px"
    });
    input.addEventListener("input", (e) => {
      this.urlValue = e.target.value;
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") void this.submit();
    });
    const btnRow = contentEl.createEl("div");
    Object.assign(btnRow.style, {
      display: "flex",
      gap: "8px",
      justifyContent: "flex-end"
    });
    const cancelBtn = btnRow.createEl("button", { text: "Cancel" });
    cancelBtn.addEventListener("click", () => this.close());
    const importBtn = btnRow.createEl("button", {
      text: "Import",
      cls: "mod-cta"
    });
    importBtn.addEventListener("click", () => void this.submit());
    window.setTimeout(() => input.focus(), 50);
  }
  async submit() {
    this.close();
    await this.plugin.importCharacter(this.urlValue.trim());
  }
  onClose() {
    this.contentEl.empty();
  }
};
var DiceRollerModal = class extends import_obsidian.Modal {
  // null = show all
  constructor(app, plugin) {
    super(app);
    this.filterDie = null;
    this.plugin = plugin;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h2", { text: "\u{1F3B2} Dice Roller" });
    const dice = [
      { label: "d4", sides: 4 },
      { label: "d6", sides: 6 },
      { label: "d8", sides: 8 },
      { label: "d10", sides: 10 },
      { label: "d12", sides: 12 },
      { label: "d20", sides: 20 },
      { label: "d100", sides: 100 }
    ];
    const btnGrid = contentEl.createEl("div");
    Object.assign(btnGrid.style, {
      display: "flex",
      flexWrap: "wrap",
      gap: "8px",
      marginBottom: "16px"
    });
    const resultEl = contentEl.createEl("div");
    Object.assign(resultEl.style, {
      textAlign: "center",
      fontSize: "48px",
      fontWeight: "bold",
      margin: "12px 0",
      minHeight: "64px",
      letterSpacing: "2px"
    });
    resultEl.setText("\u2014");
    const subtitleEl = contentEl.createEl("div");
    Object.assign(subtitleEl.style, {
      textAlign: "center",
      fontSize: "13px",
      color: "var(--text-muted)",
      marginBottom: "16px"
    });
    for (const die of dice) {
      const btn = btnGrid.createEl("button", {
        text: die.label,
        cls: "mod-cta"
      });
      Object.assign(btn.style, {
        flex: "1 1 calc(14% - 8px)",
        minWidth: "52px",
        padding: "10px 4px",
        fontSize: "15px",
        fontWeight: "600"
      });
      btn.addEventListener("click", () => {
        const roll = Math.floor(Math.random() * die.sides) + 1;
        const now = /* @__PURE__ */ new Date();
        const timestamp = now.toLocaleString();
        this.plugin.rollHistory.unshift({
          die: die.label,
          result: roll,
          modifier: 0,
          label: die.label,
          timestamp
        });
        if (this.plugin.rollHistory.length > 50)
          this.plugin.rollHistory.length = 50;
        resultEl.setText(`${roll}`);
        subtitleEl.setText(`${die.label} rolled at ${timestamp}`);
        new import_obsidian.Notice(`\u{1F3B2} ${die.label}: ${roll}`, 4e3);
        this.renderHistory();
      });
    }
    contentEl.createEl("h3", { text: "Roll History" });
    const controlsEl = contentEl.createEl("div");
    Object.assign(controlsEl.style, {
      display: "flex",
      gap: "6px",
      marginBottom: "8px",
      flexWrap: "wrap"
    });
    const filterLabel = controlsEl.createEl("label");
    Object.assign(filterLabel.style, { fontSize: "12px", display: "flex", alignItems: "center", gap: "4px" });
    filterLabel.setText("Filter:");
    const filterSelect = filterLabel.createEl("select");
    filterSelect.add(new Option("All dice", ""));
    for (const die of dice) {
      filterSelect.add(new Option(die.label, die.label));
    }
    filterSelect.addEventListener("change", (e) => {
      this.filterDie = e.target.value || null;
      this.renderHistory();
    });
    Object.assign(filterSelect.style, { fontSize: "12px", padding: "2px 4px" });
    const exportBtn = controlsEl.createEl("button", { text: "Export CSV" });
    Object.assign(exportBtn.style, { fontSize: "11px", padding: "3px 8px" });
    exportBtn.addEventListener("click", () => this.exportHistoryCSV());
    const copyBtn = controlsEl.createEl("button", { text: "Copy History" });
    Object.assign(copyBtn.style, { fontSize: "11px", padding: "3px 8px" });
    copyBtn.addEventListener("click", () => this.copyHistoryToClipboard());
    const historyEl = contentEl.createEl("div");
    Object.assign(historyEl.style, {
      maxHeight: "200px",
      overflowY: "auto",
      border: "1px solid var(--background-modifier-border)",
      borderRadius: "6px",
      padding: "6px 8px"
    });
    this.historyEl = historyEl;
    const statsEl = contentEl.createEl("div");
    Object.assign(statsEl.style, {
      marginTop: "12px",
      fontSize: "12px",
      color: "var(--text-muted)",
      padding: "8px",
      background: "var(--background-secondary)",
      borderRadius: "4px"
    });
    this.statsEl = statsEl;
    const clearBtn = contentEl.createEl("button", { text: "Clear History" });
    Object.assign(clearBtn.style, {
      marginTop: "8px",
      fontSize: "12px"
    });
    clearBtn.addEventListener("click", () => {
      this.plugin.rollHistory = [];
      this.renderHistory();
    });
    this.renderHistory();
  }
  getFilteredHistory() {
    if (!this.filterDie) return this.plugin.rollHistory;
    return this.plugin.rollHistory.filter((r) => r.die === this.filterDie);
  }
  renderHistory() {
    const historyEl = this.historyEl;
    const statsEl = this.statsEl;
    const filtered = this.getFilteredHistory();
    historyEl.empty();
    if (filtered.length === 0) {
      const empty = historyEl.createEl("div", { text: "No rolls yet." });
      Object.assign(empty.style, {
        color: "var(--text-muted)",
        fontSize: "13px",
        padding: "4px 0"
      });
    } else {
      for (const entry of filtered) {
        const row = historyEl.createEl("div");
        Object.assign(row.style, {
          display: "flex",
          justifyContent: "space-between",
          padding: "3px 0",
          borderBottom: "1px solid var(--background-modifier-border)",
          fontSize: "13px"
        });
        const entryModStr = entry.modifier >= 0 ? `+${entry.modifier}` : `${entry.modifier}`;
        const entryTotal = entry.result + entry.modifier;
        row.createEl("span", {
          text: `\u{1F3B2} ${entry.label}: ${entry.die}(${entry.result})${entry.modifier !== 0 ? entryModStr : ""} = ${entryTotal}`
        });
        const ts = row.createEl("span", { text: entry.timestamp });
        Object.assign(ts.style, { color: "var(--text-muted)" });
      }
    }
    this.updateStats(filtered, statsEl);
  }
  updateStats(filtered, statsEl) {
    if (filtered.length === 0) {
      statsEl.setText("");
      return;
    }
    const results = filtered.map((r) => r.result);
    const avg = (results.reduce((a, b) => a + b, 0) / results.length).toFixed(2);
    const max = Math.max(...results);
    const min = Math.min(...results);
    const nat20s = results.filter((r) => r === 20).length;
    const nat1s = results.filter((r) => r === 1).length;
    const freq = {};
    results.forEach((r) => {
      freq[r] = (freq[r] ?? 0) + 1;
    });
    const mode = Object.entries(freq).sort((a, b) => b[1] - a[1])[0];
    const modeStr = mode ? `${mode[0]} (${mode[1]}\xD7)` : "\u2014";
    let statsText = `Avg: ${avg} | Max: ${max} | Min: ${min} | Mode: ${modeStr}`;
    if (nat20s > 0) statsText += ` | \u{1F389} ${nat20s}\xD7`;
    if (nat1s > 0) statsText += ` | \u{1F480} ${nat1s}\xD7`;
    statsEl.setText(statsText);
  }
  exportHistoryCSV() {
    const filtered = this.getFilteredHistory();
    if (filtered.length === 0) {
      new import_obsidian.Notice("No rolls to export.", 2e3);
      return;
    }
    let csv = "Die,Result,Modifier,Total,Timestamp\n";
    for (const entry of filtered) {
      const total = entry.result + entry.modifier;
      csv += `${entry.die},${entry.result},${entry.modifier},${total},"${entry.timestamp}"
`;
    }
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `roll-history-${(/* @__PURE__ */ new Date()).toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    new import_obsidian.Notice("History exported as CSV.", 2e3);
  }
  copyHistoryToClipboard() {
    const filtered = this.getFilteredHistory();
    if (filtered.length === 0) {
      new import_obsidian.Notice("No rolls to copy.", 2e3);
      return;
    }
    let text = "Roll History:\n";
    for (const entry of filtered) {
      const modStr2 = entry.modifier >= 0 ? `+${entry.modifier}` : `${entry.modifier}`;
      const total = entry.result + entry.modifier;
      text += `${entry.die}(${entry.result})${entry.modifier !== 0 ? modStr2 : ""} = ${total} [${entry.timestamp}]
`;
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.cssText = "position:fixed;top:-9999px;left:-9999px;opacity:0;";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try {
      document.execCommand("copy");
      new import_obsidian.Notice("History copied to clipboard.", 2e3);
    } catch {
      new import_obsidian.Notice("Copy failed \u2014 please copy the text manually.", 3e3);
    } finally {
      document.body.removeChild(ta);
    }
  }
  onClose() {
    this.contentEl.empty();
  }
};
async function fetch5eData(baseUrl, type, name) {
  const clean = baseUrl.replace(/\/$/, "");
  const urls = {
    spells: `${clean}/data/spells/spells-phb.json`,
    items: `${clean}/data/items.json`,
    classfeature: `${clean}/data/classfeature.json`,
    races: `${clean}/data/races.json`
  };
  try {
    const resp = await (0, import_obsidian.requestUrl)({ url: urls[type], headers: { Accept: "application/json" } });
    if (resp.status < 200 || resp.status >= 300) return null;
    const json = resp.json;
    const keyMap = { spells: "spell", items: "item", classfeature: "classFeature", races: "race" };
    const arr = json[keyMap[type]];
    if (!arr) return null;
    const lower = name.toLowerCase();
    return arr.find((e) => e["name"]?.toLowerCase() === lower) ?? null;
  } catch {
    return null;
  }
}
function render5eDescription(entry) {
  const entries = entry["entries"];
  if (!entries) return entry["desc"] ?? "";
  return entries.map((e) => {
    if (typeof e === "string") return e;
    const obj = e;
    if (obj["type"] === "entries") return `**${obj["name"] ?? ""}**
${obj["entries"]?.join("\n") ?? ""}`;
    if (obj["type"] === "list") return obj["items"]?.map((i) => `\u2022 ${i}`).join("\n") ?? "";
    if (obj["type"] === "table") {
      const cols = obj["colLabels"] ?? [];
      const rows = obj["rows"] ?? [];
      return `| ${cols.join(" | ")} |
|${cols.map(() => "---").join("|")}|
` + rows.map((r) => `| ${r.join(" | ")} |`).join("\n");
    }
    return JSON.stringify(e);
  }).join("\n\n");
}
var FullCharacterSheetModal = class extends import_obsidian.Modal {
  constructor(app, plugin, char, stats, pb) {
    super(app);
    this.rollLog = [];
    this.rollLogEl = null;
    this.plugin = plugin;
    this.char = char;
    this.stats = stats;
    this.pb = pb;
    this.modalEl.style.cssText += ";width:min(900px,95vw);max-height:92vh;overflow-y:auto;";
  }
  // ── Roll helpers ─────────────────────────────────────────────────────────
  mod(score) {
    return Math.floor((score - 10) / 2);
  }
  modStr(n) {
    return n >= 0 ? `+${n}` : `${n}`;
  }
  rollD20(modifier, label) {
    const raw = Math.floor(Math.random() * 20) + 1;
    const total = raw + modifier;
    const modStr2 = this.modStr(modifier);
    const text = `\u{1F3B2} ${label}: d20(${raw})${modStr2} = ${total}`;
    const isCrit = raw === 20;
    const isFumble = raw === 1;
    const ts = (/* @__PURE__ */ new Date()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    this.rollLog.unshift({ text: (isCrit ? "\u{1F389} " : isFumble ? "\u{1F480} " : "") + text, ts });
    if (this.rollLog.length > 30) this.rollLog.length = 30;
    this.refreshRollLog();
    new import_obsidian.Notice(text, 4e3);
    this.plugin.rollHistory.unshift({ die: "d20", result: raw, modifier, label, timestamp: (/* @__PURE__ */ new Date()).toLocaleString() });
  }
  rollDamage(dice, bonus, label) {
    if (!dice) {
      new import_obsidian.Notice(`${label}: no damage dice`, 2e3);
      return;
    }
    const match = dice.match(/^(\d+)d(\d+)$/);
    if (!match) {
      new import_obsidian.Notice(`${label}: ${dice}+${bonus}`, 2e3);
      return;
    }
    let total = bonus;
    const rolls = [];
    const count = parseInt(match[1]);
    const sides = parseInt(match[2]);
    for (let i = 0; i < count; i++) {
      const r = Math.floor(Math.random() * sides) + 1;
      rolls.push(r);
      total += r;
    }
    const bonusStr = bonus !== 0 ? bonus >= 0 ? `+${bonus}` : `${bonus}` : "";
    const text = `\u{1F3B2} ${label} DMG: [${rolls.join(",")}]${bonusStr} = ${total}`;
    const ts = (/* @__PURE__ */ new Date()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    this.rollLog.unshift({ text, ts });
    if (this.rollLog.length > 30) this.rollLog.length = 30;
    this.refreshRollLog();
    new import_obsidian.Notice(text, 4e3);
  }
  refreshRollLog() {
    if (!this.rollLogEl) return;
    this.rollLogEl.empty();
    if (this.rollLog.length === 0) {
      this.rollLogEl.createEl("div", { text: "No rolls yet." }).style.cssText = "color:var(--text-muted);font-size:12px;padding:4px 0;";
      return;
    }
    for (const entry of this.rollLog) {
      const row = this.rollLogEl.createEl("div");
      row.style.cssText = "display:flex;justify-content:space-between;padding:3px 0;border-bottom:1px solid var(--background-modifier-border);font-size:12px;";
      row.createEl("span").setText(entry.text);
      const ts = row.createEl("span");
      ts.setText(entry.ts);
      ts.style.cssText = "color:var(--text-muted);margin-left:8px;white-space:nowrap;";
    }
  }
  // ── HP state ─────────────────────────────────────────────────────────────
  loadHP() {
    const key = `dnd-hp-${this.char.id}`;
    const conScore = this.stats["con"] ?? 10;
    const totalLevel = calcLevel(this.char.classes ?? []);
    const allMods = [
      ...this.char.modifiers?.class ?? [],
      ...this.char.modifiers?.race ?? [],
      ...this.char.modifiers?.background ?? [],
      ...this.char.modifiers?.feat ?? [],
      ...this.char.modifiers?.item ?? []
    ];
    try {
      const raw = this.plugin.sessionState.get(key);
      if (raw) {
        const s = JSON.parse(raw);
        const hp2 = calcHP(this.char, conScore, totalLevel, allMods);
        s.max = hp2.max;
        return s;
      }
    } catch {
    }
    const hp = calcHP(this.char, conScore, totalLevel, allMods);
    return { max: hp.max, current: hp.current, temp: hp.temp, dsS: 0, dsF: 0, log: [] };
  }
  saveHP(s) {
    this.plugin.sessionState.set(`dnd-hp-${this.char.id}`, JSON.stringify(s));
  }
  // ── Section builders ─────────────────────────────────────────────────────
  sectionEl(parent, title) {
    const wrap = parent.createEl("div");
    wrap.style.cssText = "margin-bottom:24px;";
    const hdr = wrap.createEl("div");
    hdr.style.cssText = "font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--text-muted);border-bottom:1px solid var(--background-modifier-border);padding-bottom:4px;margin-bottom:12px;";
    hdr.setText(title);
    return wrap;
  }
  pill(parent, label, value, sub) {
    const p = parent.createEl("div");
    p.style.cssText = "display:flex;flex-direction:column;align-items:center;background:var(--background-secondary);border:1px solid var(--background-modifier-border);border-radius:8px;padding:10px 14px;min-width:70px;";
    const lbl = p.createEl("div");
    lbl.setText(label);
    lbl.style.cssText = "font-size:10px;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:.08em;";
    const val = p.createEl("div");
    val.setText(value);
    val.style.cssText = "font-size:22px;font-weight:900;color:var(--text-normal);line-height:1.1;";
    if (sub) {
      const s = p.createEl("div");
      s.setText(sub);
      s.style.cssText = "font-size:11px;color:var(--text-muted);margin-top:2px;";
    }
  }
  rollBtn(parent, label, modifier) {
    const btn = parent.createEl("button");
    btn.setText(`${this.modStr(modifier)}`);
    btn.style.cssText = "padding:2px 8px;border-radius:4px;border:1px solid var(--interactive-accent);background:transparent;color:var(--interactive-accent);font-size:12px;font-weight:700;cursor:pointer;transition:background .15s,color .15s;white-space:nowrap;";
    btn.addEventListener("mouseenter", () => {
      btn.style.background = "var(--interactive-accent)";
      btn.style.color = "var(--text-on-accent)";
    });
    btn.addEventListener("mouseleave", () => {
      btn.style.background = "transparent";
      btn.style.color = "var(--interactive-accent)";
    });
    btn.addEventListener("click", () => this.rollD20(modifier, label));
    return btn;
  }
  // ── onOpen ───────────────────────────────────────────────────────────────
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.style.cssText = "padding:0;";
    const char = this.char;
    const stats = this.stats;
    const pb = this.pb;
    const classes = char.classes ?? [];
    const totalLevel = calcLevel(classes);
    const classString = classes.map((c) => `${c.definition?.name ?? "?"} ${c.level ?? 0}`).join(" / ");
    const raceName = char.race?.fullName ?? char.race?.baseName ?? "Unknown";
    const sheetAllMods = [
      ...char.modifiers?.class ?? [],
      ...char.modifiers?.race ?? [],
      ...char.modifiers?.background ?? [],
      ...char.modifiers?.feat ?? [],
      ...char.modifiers?.item ?? []
    ];
    const sheetStatsById = { 1: stats.str, 2: stats.dex, 3: stats.con, 4: stats.int, 5: stats.wis, 6: stats.cha };
    const ac = calcAC(char, stats.dex, sheetStatsById, sheetAllMods);
    const speed = char.race?.weightSpeeds?.normal?.walk ?? 30;
    const initMod = this.mod(stats.dex);
    const hpState = this.loadHP();
    const allMods = [
      ...char.modifiers?.class ?? [],
      ...char.modifiers?.race ?? [],
      ...char.modifiers?.background ?? [],
      ...char.modifiers?.feat ?? [],
      ...char.modifiers?.item ?? []
    ];
    const root = contentEl.createEl("div");
    root.style.cssText = "display:grid;grid-template-columns:1fr 300px;grid-template-rows:auto 1fr;gap:0;min-height:600px;";
    const mainCol = root.createEl("div");
    mainCol.style.cssText = "padding:20px 20px 20px 24px;overflow-y:auto;border-right:1px solid var(--background-modifier-border);";
    const sideCol = root.createEl("div");
    sideCol.style.cssText = "padding:16px;overflow-y:auto;background:var(--background-secondary);";
    const header = mainCol.createEl("div");
    header.style.cssText = "display:flex;align-items:center;gap:16px;margin-bottom:20px;padding-bottom:16px;border-bottom:1px solid var(--background-modifier-border);";
    if (char.avatarUrl) {
      const avatar = header.createEl("img");
      avatar.src = char.avatarUrl;
      avatar.style.cssText = "width:64px;height:64px;border-radius:50%;object-fit:cover;border:2px solid var(--interactive-accent);flex-shrink:0;";
    }
    const headerText = header.createEl("div");
    const nameEl = headerText.createEl("div");
    nameEl.setText(char.name ?? "Unknown");
    nameEl.style.cssText = "font-size:22px;font-weight:900;color:var(--text-normal);line-height:1.1;";
    const subEl = headerText.createEl("div");
    subEl.setText(`${classString} \u2022 ${raceName} \u2022 Level ${totalLevel}`);
    subEl.style.cssText = "font-size:13px;color:var(--text-muted);margin-top:3px;";
    const closeBtn = header.createEl("button");
    closeBtn.setText("\u2715 Close");
    closeBtn.style.cssText = "margin-left:auto;padding:6px 14px;border-radius:6px;border:1px solid var(--background-modifier-border);background:var(--background-primary);color:var(--text-muted);font-size:12px;cursor:pointer;flex-shrink:0;";
    closeBtn.addEventListener("click", () => this.close());
    const coreSection = this.sectionEl(mainCol, "Core Stats");
    const coreRow = coreSection.createEl("div");
    coreRow.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;";
    this.pill(coreRow, "HP", `${hpState.current}/${hpState.max}`, hpState.temp > 0 ? `+${hpState.temp} temp` : void 0);
    this.pill(coreRow, "AC", String(ac));
    this.pill(coreRow, "Speed", `${speed} ft`);
    this.pill(coreRow, "Initiative", this.modStr(initMod));
    this.pill(coreRow, "Prof. Bonus", `+${pb}`);
    const hpSection = this.sectionEl(mainCol, "HP Tracker");
    const hpWrap = hpSection.createEl("div");
    hpWrap.style.cssText = "display:flex;flex-direction:column;gap:8px;max-width:480px;";
    const barWrap = hpWrap.createEl("div");
    barWrap.style.cssText = "position:relative;height:28px;border-radius:6px;overflow:hidden;background:var(--background-modifier-border);";
    const barFill = barWrap.createEl("div");
    const barLbl = barWrap.createEl("div");
    barLbl.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.5);pointer-events:none;";
    let hpSt = { ...hpState };
    const hpPills = coreRow.querySelector("div");
    const renderHP = () => {
      const pct = Math.max(0, Math.min(100, hpSt.current / hpSt.max * 100));
      barFill.style.cssText = `height:100%;width:${pct}%;background:${pct > 50 ? "#4ade80" : pct > 25 ? "#eab308" : "#ef4444"};transition:width .25s ease,background .25s ease;border-radius:6px;`;
      barLbl.setText(`${hpSt.current} / ${hpSt.max} HP${hpSt.temp > 0 ? ` (+${hpSt.temp} temp)` : ""}`);
      const hpPillVal = coreRow.querySelector("div div:nth-child(2)");
      if (hpPillVal) hpPillVal.setText(`${hpSt.current}/${hpSt.max}`);
      dsSPips.forEach((p, i) => {
        p.style.background = i < hpSt.dsS ? "#4ade80" : "transparent";
      });
      dsFPips.forEach((p, i) => {
        p.style.background = i < hpSt.dsF ? "#ef4444" : "transparent";
      });
      this.saveHP(hpSt);
    };
    const addHPLog = (msg) => {
      const ts = (/* @__PURE__ */ new Date()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      hpSt.log = hpSt.log ?? [];
      hpSt.log.unshift(`[${ts}] ${msg}`);
      if (hpSt.log.length > 20) hpSt.log.length = 20;
    };
    const dmgRow = hpWrap.createEl("div");
    dmgRow.style.cssText = "display:flex;gap:6px;align-items:center;";
    const amtInput = dmgRow.createEl("input");
    amtInput.type = "number";
    amtInput.min = "0";
    amtInput.value = "1";
    amtInput.style.cssText = "width:60px;padding:5px 6px;font-size:14px;border-radius:5px;border:1px solid var(--background-modifier-border);background:var(--background-primary);color:var(--text-normal);text-align:center;";
    const getAmt = () => Math.max(0, parseInt(amtInput.value, 10) || 0);
    const dmgBtn = dmgRow.createEl("button");
    dmgBtn.setText("\u2694\uFE0F Damage");
    dmgBtn.style.cssText = "flex:1;padding:6px 0;border-radius:5px;border:none;background:#ef4444;color:#fff;font-weight:700;font-size:13px;cursor:pointer;";
    dmgBtn.addEventListener("click", () => {
      const n = getAmt();
      const fromT = Math.min(hpSt.temp, n);
      hpSt.temp = hpSt.temp - fromT;
      hpSt.current = Math.max(0, hpSt.current - (n - fromT));
      addHPLog(`\u2694\uFE0F \u2212${n} dmg \u2192 ${hpSt.current} HP`);
      renderHP();
    });
    const healBtn = dmgRow.createEl("button");
    healBtn.setText("\u{1F49A} Heal");
    healBtn.style.cssText = "flex:1;padding:6px 0;border-radius:5px;border:none;background:#4ade80;color:#1a1a1a;font-weight:700;font-size:13px;cursor:pointer;";
    healBtn.addEventListener("click", () => {
      const n = getAmt();
      hpSt.current = Math.min(hpSt.max, hpSt.current + n);
      addHPLog(`\u{1F49A} +${n} heal \u2192 ${hpSt.current} HP`);
      renderHP();
    });
    const quickRow = hpWrap.createEl("div");
    quickRow.style.cssText = "display:flex;gap:4px;";
    const qBtn = (lbl, d) => {
      const b = quickRow.createEl("button");
      b.setText(lbl);
      b.style.cssText = "flex:1;padding:4px 0;border-radius:4px;border:1px solid var(--background-modifier-border);background:var(--background-primary);color:var(--text-normal);font-size:12px;cursor:pointer;";
      b.addEventListener("click", () => {
        if (d < 0) {
          const ft = Math.min(hpSt.temp, -d);
          hpSt.temp -= ft;
          hpSt.current = Math.max(0, hpSt.current - (-d - ft));
          addHPLog(`\u2694\uFE0F ${d} \u2192 ${hpSt.current} HP`);
        } else if (d === 0) {
          hpSt.current = hpSt.max;
          addHPLog(`\u2728 Full rest \u2192 ${hpSt.max} HP`);
        } else {
          hpSt.current = Math.min(hpSt.max, hpSt.current + d);
          addHPLog(`\u{1F49A} +${d} \u2192 ${hpSt.current} HP`);
        }
        renderHP();
      });
    };
    qBtn("\u221210", -10);
    qBtn("\u22125", -5);
    qBtn("\u22121", -1);
    qBtn("Full", 0);
    qBtn("+1", 1);
    qBtn("+5", 5);
    qBtn("+10", 10);
    const tmpRow = hpWrap.createEl("div");
    tmpRow.style.cssText = "display:flex;gap:6px;align-items:center;";
    const tmpLbl = tmpRow.createEl("span");
    tmpLbl.setText("Temp HP:");
    tmpLbl.style.cssText = "font-size:12px;color:var(--text-muted);white-space:nowrap;";
    const tmpInput = tmpRow.createEl("input");
    tmpInput.type = "number";
    tmpInput.min = "0";
    tmpInput.value = String(hpSt.temp);
    tmpInput.style.cssText = "width:60px;padding:5px 6px;font-size:13px;border-radius:5px;border:1px solid var(--background-modifier-border);background:var(--background-primary);color:var(--text-normal);text-align:center;";
    const setTmpBtn = tmpRow.createEl("button");
    setTmpBtn.setText("Set");
    setTmpBtn.style.cssText = "padding:5px 10px;border-radius:5px;border:1px solid var(--background-modifier-border);background:var(--background-primary);color:var(--text-normal);font-size:12px;cursor:pointer;";
    setTmpBtn.addEventListener("click", () => {
      hpSt.temp = Math.max(0, parseInt(tmpInput.value, 10) || 0);
      addHPLog(`\u{1F499} Temp HP set to ${hpSt.temp}`);
      renderHP();
    });
    const clrTmpBtn = tmpRow.createEl("button");
    clrTmpBtn.setText("Clear");
    clrTmpBtn.style.cssText = "padding:5px 10px;border-radius:5px;border:1px solid var(--background-modifier-border);background:var(--background-primary);color:var(--text-muted);font-size:12px;cursor:pointer;";
    clrTmpBtn.addEventListener("click", () => {
      hpSt.temp = 0;
      tmpInput.value = "0";
      addHPLog("\u{1F499} Temp HP cleared");
      renderHP();
    });
    const dsSect = hpWrap.createEl("div");
    dsSect.style.cssText = "display:flex;gap:16px;align-items:center;flex-wrap:wrap;";
    const dsSPips = [];
    const dsFPips = [];
    const makePips = (color, pips, get, set) => {
      const grp = dsSect.createEl("div");
      grp.style.cssText = "display:flex;align-items:center;gap:5px;";
      for (let i = 1; i <= 3; i++) {
        const p = grp.createEl("button");
        const idx = i;
        p.style.cssText = `width:18px;height:18px;border-radius:50%;border:2px solid ${color};background:transparent;cursor:pointer;transition:background .15s;`;
        p.addEventListener("click", () => {
          set(get() >= idx ? idx - 1 : idx);
          renderHP();
        });
        pips.push(p);
      }
    };
    makePips("#4ade80", dsSPips, () => hpSt.dsS, (n) => {
      hpSt.dsS = n;
    });
    makePips("#ef4444", dsFPips, () => hpSt.dsF, (n) => {
      hpSt.dsF = n;
    });
    const dsRstBtn = dsSect.createEl("button");
    dsRstBtn.setText("Reset Saves");
    dsRstBtn.style.cssText = "padding:3px 8px;border-radius:4px;border:1px solid var(--background-modifier-border);background:var(--background-primary);color:var(--text-muted);font-size:11px;cursor:pointer;";
    dsRstBtn.addEventListener("click", () => {
      hpSt.dsS = 0;
      hpSt.dsF = 0;
      addHPLog("\u{1F504} Death saves reset");
      renderHP();
    });
    renderHP();
    const abilSection = this.sectionEl(mainCol, "Ability Scores");
    const abilGrid = abilSection.createEl("div");
    abilGrid.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;";
    const abilDefs = [
      { key: "str", label: "STR" },
      { key: "dex", label: "DEX" },
      { key: "con", label: "CON" },
      { key: "int", label: "INT" },
      { key: "wis", label: "WIS" },
      { key: "cha", label: "CHA" }
    ];
    for (const { key, label } of abilDefs) {
      const score = stats[key];
      const modNum = this.mod(score);
      const card = abilGrid.createEl("div");
      card.style.cssText = "display:flex;flex-direction:column;align-items:center;background:var(--background-secondary);border:1px solid var(--background-modifier-border);border-radius:8px;padding:10px 14px;min-width:72px;cursor:pointer;transition:border-color .15s;";
      card.addEventListener("mouseenter", () => {
        card.style.borderColor = "var(--interactive-accent)";
      });
      card.addEventListener("mouseleave", () => {
        card.style.borderColor = "var(--background-modifier-border)";
      });
      card.addEventListener("click", () => this.rollD20(modNum, `${label} Check`));
      const lbl = card.createEl("div");
      lbl.setText(label);
      lbl.style.cssText = "font-size:10px;font-weight:700;color:var(--text-muted);text-transform:uppercase;";
      const scoreEl = card.createEl("div");
      scoreEl.setText(String(score));
      scoreEl.style.cssText = "font-size:22px;font-weight:900;line-height:1.1;";
      const modEl = card.createEl("div");
      modEl.setText(this.modStr(modNum));
      modEl.style.cssText = "font-size:13px;color:var(--interactive-accent);font-weight:700;";
      const hint = card.createEl("div");
      hint.setText("click to roll");
      hint.style.cssText = "font-size:9px;color:var(--text-faint);margin-top:2px;";
    }
    const saveSection = this.sectionEl(mainCol, "Saving Throws");
    const saveGrid = saveSection.createEl("div");
    saveGrid.style.cssText = "display:grid;grid-template-columns:repeat(3,1fr);gap:6px;";
    const saveDefs = [
      { key: "str", label: "Strength", subType: "strength-saving-throws" },
      { key: "dex", label: "Dexterity", subType: "dexterity-saving-throws" },
      { key: "con", label: "Constitution", subType: "constitution-saving-throws" },
      { key: "int", label: "Intelligence", subType: "intelligence-saving-throws" },
      { key: "wis", label: "Wisdom", subType: "wisdom-saving-throws" },
      { key: "cha", label: "Charisma", subType: "charisma-saving-throws" }
    ];
    for (const { key, label, subType } of saveDefs) {
      const isProficient = allMods.some((m) => m.type === "proficiency" && m.subType === subType);
      const modNum = this.mod(stats[key]) + (isProficient ? pb : 0);
      const row = saveGrid.createEl("div");
      row.style.cssText = "display:flex;align-items:center;justify-content:space-between;background:var(--background-secondary);border:1px solid var(--background-modifier-border);border-radius:6px;padding:6px 10px;";
      const left = row.createEl("div");
      left.style.cssText = "display:flex;align-items:center;gap:6px;";
      const dot = left.createEl("span");
      dot.setText(isProficient ? "\u25CF" : "\u25CB");
      dot.style.cssText = `color:${isProficient ? "var(--interactive-accent)" : "var(--text-faint)"};font-size:10px;`;
      const _lbl = left.createEl("span");
      _lbl.setText(label);
      _lbl.style.cssText = "font-size:12px;";
      this.rollBtn(row, `${label} Save`, modNum);
    }
    const skillSection = this.sectionEl(mainCol, "Skills");
    const skillGrid = skillSection.createEl("div");
    skillGrid.style.cssText = "display:grid;grid-template-columns:repeat(2,1fr);gap:5px;";
    const skillDefs = [
      { label: "Acrobatics", key: "dex", subType: "acrobatics" },
      { label: "Animal Handling", key: "wis", subType: "animal-handling" },
      { label: "Arcana", key: "int", subType: "arcana" },
      { label: "Athletics", key: "str", subType: "athletics" },
      { label: "Deception", key: "cha", subType: "deception" },
      { label: "History", key: "int", subType: "history" },
      { label: "Insight", key: "wis", subType: "insight" },
      { label: "Intimidation", key: "cha", subType: "intimidation" },
      { label: "Investigation", key: "int", subType: "investigation" },
      { label: "Medicine", key: "wis", subType: "medicine" },
      { label: "Nature", key: "int", subType: "nature" },
      { label: "Perception", key: "wis", subType: "perception" },
      { label: "Performance", key: "cha", subType: "performance" },
      { label: "Persuasion", key: "cha", subType: "persuasion" },
      { label: "Religion", key: "int", subType: "religion" },
      { label: "Sleight of Hand", key: "dex", subType: "sleight-of-hand" },
      { label: "Stealth", key: "dex", subType: "stealth" },
      { label: "Survival", key: "wis", subType: "survival" }
    ];
    for (const { label, key, subType } of skillDefs) {
      const isProficient = allMods.some((m) => m.type === "proficiency" && m.subType === subType);
      const isExpertise = allMods.some((m) => m.type === "expertise" && m.subType === subType);
      const bonus = this.mod(stats[key]) + (isExpertise ? pb * 2 : isProficient ? pb : 0);
      const row = skillGrid.createEl("div");
      row.style.cssText = "display:flex;align-items:center;justify-content:space-between;background:var(--background-secondary);border:1px solid var(--background-modifier-border);border-radius:5px;padding:5px 8px;";
      const left = row.createEl("div");
      left.style.cssText = "display:flex;align-items:center;gap:5px;";
      const dot = left.createEl("span");
      dot.setText(isExpertise ? "\u2605" : isProficient ? "\u25CF" : "\u25CB");
      dot.style.cssText = `color:${isExpertise ? "#f59e0b" : isProficient ? "var(--interactive-accent)" : "var(--text-faint)"};font-size:10px;`;
      const _lbl = left.createEl("span");
      _lbl.setText(label);
      _lbl.style.cssText = "font-size:12px;";
      this.rollBtn(row, `${label} Check`, bonus);
    }
    const actions = extractActions(char, stats, pb);
    if (actions.length) {
      const actSection = this.sectionEl(mainCol, "Actions & Attacks");
      for (const action of actions) {
        const row = actSection.createEl("div");
        row.style.cssText = "display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:var(--background-secondary);border:1px solid var(--background-modifier-border);border-radius:6px;padding:8px 12px;margin-bottom:6px;";
        const nameEl2 = row.createEl("span");
        nameEl2.setText(`${action.isSpell ? "\u2728" : "\u2694\uFE0F"} ${action.name}`);
        nameEl2.style.cssText = "flex:1;font-size:13px;font-weight:600;";
        if (action.notes) {
          const notesEl = row.createEl("span");
          notesEl.setText(action.notes);
          notesEl.style.cssText = "font-size:11px;color:var(--text-muted);";
        }
        if (action.attackBonus != null) {
          const atkBtn = row.createEl("button");
          atkBtn.setText(`\u{1F3B2} ATK ${this.modStr(action.attackBonus)}`);
          atkBtn.style.cssText = "padding:4px 10px;border-radius:5px;border:none;background:var(--interactive-accent);color:var(--text-on-accent);font-size:12px;font-weight:700;cursor:pointer;";
          atkBtn.addEventListener("click", () => this.rollD20(action.attackBonus, `${action.name} Attack`));
        }
        const hasDmg = action.damageDice != null || action.damageBonus !== 0;
        if (hasDmg) {
          const dmgStr = action.damageDice ? `${action.damageDice}${action.damageBonus !== 0 ? this.modStr(action.damageBonus) : ""}` : `${action.damageBonus}`;
          const dmgBtn2 = row.createEl("button");
          dmgBtn2.setText(`\u{1F3B2} DMG ${dmgStr}`);
          dmgBtn2.style.cssText = "padding:4px 10px;border-radius:5px;border:none;background:#ef4444;color:#fff;font-size:12px;font-weight:700;cursor:pointer;";
          dmgBtn2.addEventListener("click", () => this.rollDamage(action.damageDice, action.damageBonus, action.name));
          if (this.plugin.settings.fiveEtoolsEnabled) {
            const infoBtn = row.createEl("button");
            infoBtn.setText("\u{1F4D6}");
            infoBtn.title = "Fetch from 5etools";
            infoBtn.style.cssText = "padding:4px 8px;border-radius:5px;border:1px solid var(--background-modifier-border);background:var(--background-primary);color:var(--text-muted);font-size:12px;cursor:pointer;";
            infoBtn.addEventListener("click", async () => {
              infoBtn.setText("\u23F3");
              infoBtn.disabled = true;
              const entry = await fetch5eData(this.plugin.settings.fiveEtoolsBaseUrl, "items", action.name);
              infoBtn.setText("\u{1F4D6}");
              infoBtn.disabled = false;
              if (!entry) {
                new import_obsidian.Notice(`No 5etools entry found for "${action.name}"`, 2e3);
                return;
              }
              new FiveEDataModal(this.app, action.name, render5eDescription(entry)).open();
            });
          }
        }
      }
    }
    const spellSlots = char.spellSlots;
    if (spellSlots) {
      const slots = Array.isArray(spellSlots) ? spellSlots : Object.values(spellSlots);
      const sheetSlotMaxes = calcSpellSlotMaxes(char.classes ?? []);
      const usefulSlots = slots.filter((s) => {
        const idx = (s.level ?? 1) - 1;
        return (sheetSlotMaxes[idx] ?? 0) + (s.available ?? 0) > 0;
      });
      if (usefulSlots.length) {
        const slotSection = this.sectionEl(mainCol, "Spell Slots");
        const slotKey = `dnd-slots-${char.id}`;
        const loadSlots = () => {
          try {
            return JSON.parse(this.plugin.sessionState.get(slotKey) ?? "null") ?? {};
          } catch {
            return {};
          }
        };
        const saveSlots = (d) => this.plugin.sessionState.set(slotKey, JSON.stringify(d));
        let usedSlots = loadSlots();
        for (const slot of usefulSlots) {
          const lvl = slot.level ?? 0;
          const idx = lvl - 1;
          const maxPips = (sheetSlotMaxes[idx] ?? 0) + (slot.available ?? 0);
          const slotRow = slotSection.createEl("div");
          slotRow.style.cssText = "display:flex;align-items:center;gap:10px;margin-bottom:8px;";
          const lvlLbl = slotRow.createEl("span");
          lvlLbl.setText(`Level ${lvl}`);
          lvlLbl.style.cssText = "font-size:12px;color:var(--text-muted);width:52px;flex-shrink:0;";
          const pipsEl = slotRow.createEl("div");
          pipsEl.style.cssText = "display:flex;gap:5px;";
          const restBtn = slotRow.createEl("button");
          restBtn.setText("Rest");
          restBtn.style.cssText = "margin-left:auto;padding:3px 8px;border-radius:4px;border:1px solid var(--background-modifier-border);background:var(--background-primary);color:var(--text-muted);font-size:11px;cursor:pointer;";
          const renderPips = () => {
            pipsEl.empty();
            const used = usedSlots[lvl] ?? 0;
            for (let i = 0; i < maxPips; i++) {
              const pip = pipsEl.createEl("button");
              const isUsed = i < used;
              pip.style.cssText = `width:18px;height:18px;border-radius:50%;border:2px solid var(--interactive-accent);background:${isUsed ? "var(--background-modifier-border)" : "var(--interactive-accent)"};cursor:pointer;transition:background .15s;`;
              const idx2 = i;
              pip.addEventListener("click", () => {
                const cur = usedSlots[lvl] ?? 0;
                usedSlots[lvl] = isUsed ? Math.max(0, cur - 1) : Math.min(maxPips, cur + 1);
                saveSlots(usedSlots);
                renderPips();
              });
            }
          };
          restBtn.addEventListener("click", () => {
            usedSlots[lvl] = 0;
            saveSlots(usedSlots);
            renderPips();
          });
          renderPips();
        }
      }
    }
    const allSpells = [];
    if (Array.isArray(char.classSpells)) {
      for (const cs of char.classSpells) for (const s of cs.spells ?? []) allSpells.push(s);
    }
    for (const src of ["race", "background", "feat", "class", "item"]) {
      for (const s of char.spells?.[src] ?? []) allSpells.push(s);
    }
    if (allSpells.length) {
      const spellSection = this.sectionEl(mainCol, "Spells");
      const byLevel = /* @__PURE__ */ new Map();
      for (const s of allSpells) {
        const lvl = s.definition?.level ?? 0;
        if (!byLevel.has(lvl)) byLevel.set(lvl, []);
        byLevel.get(lvl).push(s);
      }
      const levelNames = ["Cantrips", "1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th"];
      for (const [lvl, spells] of [...byLevel.entries()].sort((a, b) => a[0] - b[0])) {
        const lvlHdr = spellSection.createEl("div");
        lvlHdr.setText(levelNames[lvl] ?? `Level ${lvl}`);
        lvlHdr.style.cssText = "font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin:8px 0 4px 0;";
        for (const spell of spells) {
          const def = spell.definition;
          if (!def) continue;
          const sRow = spellSection.createEl("div");
          sRow.style.cssText = "display:flex;align-items:center;gap:8px;padding:5px 8px;border-radius:5px;margin-bottom:3px;background:var(--background-secondary);border:1px solid var(--background-modifier-border);cursor:pointer;transition:border-color .15s;";
          sRow.addEventListener("mouseenter", () => {
            sRow.style.borderColor = "var(--interactive-accent)";
          });
          sRow.addEventListener("mouseleave", () => {
            sRow.style.borderColor = "var(--background-modifier-border)";
          });
          const prepDot = sRow.createEl("span");
          prepDot.setText(spell.prepared ? "\u25CF" : "\u25CB");
          prepDot.style.cssText = `color:${spell.prepared ? "var(--interactive-accent)" : "var(--text-faint)"};font-size:10px;flex-shrink:0;`;
          const spellName = sRow.createEl("span");
          spellName.setText(def.name ?? "Unknown");
          spellName.style.cssText = "flex:1;font-size:13px;font-weight:600;";
          const school = sRow.createEl("span");
          school.setText(def.school ?? "");
          school.style.cssText = "font-size:11px;color:var(--text-muted);";
          if (def.concentration) {
            const conc = sRow.createEl("span");
            conc.setText("C");
            conc.style.cssText = "font-size:10px;color:#f59e0b;font-weight:700;border:1px solid #f59e0b;border-radius:3px;padding:0 3px;";
          }
          const descEl = spellSection.createEl("div");
          descEl.style.cssText = "display:none;padding:8px 12px;background:var(--background-primary);border:1px solid var(--background-modifier-border);border-top:none;border-radius:0 0 5px 5px;font-size:12px;color:var(--text-normal);white-space:pre-wrap;margin-bottom:4px;";
          let expanded = false;
          let fetched = false;
          sRow.addEventListener("click", async () => {
            expanded = !expanded;
            descEl.style.display = expanded ? "block" : "none";
            if (expanded && !fetched) {
              fetched = true;
              if (def.description) {
                descEl.setText(stripHtml(def.description));
              } else if (this.plugin.settings.fiveEtoolsEnabled) {
                descEl.setText("\u23F3 Fetching from 5etools\u2026");
                const entry = await fetch5eData(this.plugin.settings.fiveEtoolsBaseUrl, "spells", def.name ?? "");
                descEl.setText(entry ? render5eDescription(entry) : "No description available.");
              } else {
                descEl.setText("No description available. Enable 5etools integration in settings to fetch spell descriptions.");
              }
            }
          });
        }
      }
    }
    const inventory = char.inventory ?? [];
    if (inventory.length) {
      const eqSection = this.sectionEl(mainCol, "Equipment");
      const eqKey = `dnd-eq-${char.id}`;
      const loadEq = () => {
        try {
          return JSON.parse(this.plugin.sessionState.get(eqKey) ?? "null") ?? {};
        } catch {
          return {};
        }
      };
      const saveEq = (d) => this.plugin.sessionState.set(eqKey, JSON.stringify(d));
      let eqState = loadEq();
      for (const item of inventory) {
        const def = item.definition;
        if (!def) continue;
        const key = (def.name ?? "unknown").toLowerCase().replace(/\s+/g, "-");
        if (!(key in eqState)) eqState[key] = item.equipped ?? false;
        const iRow = eqSection.createEl("div");
        iRow.style.cssText = "display:flex;align-items:center;gap:8px;padding:5px 8px;border-radius:5px;margin-bottom:3px;background:var(--background-secondary);border:1px solid var(--background-modifier-border);";
        const toggle = iRow.createEl("button");
        const renderToggle = () => {
          toggle.setText(eqState[key] ? "\u2694\uFE0F" : "\u{1F392}");
          toggle.title = eqState[key] ? "Equipped \u2014 click to unequip" : "Unequipped \u2014 click to equip";
          iRow.style.opacity = eqState[key] ? "1" : "0.55";
        };
        toggle.style.cssText = "border:none;background:transparent;cursor:pointer;font-size:16px;padding:0;line-height:1;";
        toggle.addEventListener("click", () => {
          eqState[key] = !eqState[key];
          saveEq(eqState);
          renderToggle();
        });
        renderToggle();
        const itemName = iRow.createEl("span");
        itemName.setText(def.name ?? "Unknown");
        itemName.style.cssText = "flex:1;font-size:13px;";
        const qty = iRow.createEl("span");
        qty.setText(`\xD7${item.quantity ?? 1}`);
        qty.style.cssText = "font-size:12px;color:var(--text-muted);";
        if (def.weight) {
          const wt = iRow.createEl("span");
          wt.setText(`${def.weight} lb`);
          wt.style.cssText = "font-size:11px;color:var(--text-faint);";
        }
        if (this.plugin.settings.fiveEtoolsEnabled) {
          const infoBtn = iRow.createEl("button");
          infoBtn.setText("\u{1F4D6}");
          infoBtn.title = "Fetch from 5etools";
          infoBtn.style.cssText = "border:1px solid var(--background-modifier-border);background:var(--background-primary);color:var(--text-muted);border-radius:4px;font-size:12px;cursor:pointer;padding:2px 6px;";
          infoBtn.addEventListener("click", async () => {
            infoBtn.setText("\u23F3");
            infoBtn.disabled = true;
            const entry = await fetch5eData(this.plugin.settings.fiveEtoolsBaseUrl, "items", def.name ?? "");
            infoBtn.setText("\u{1F4D6}");
            infoBtn.disabled = false;
            if (!entry) {
              new import_obsidian.Notice(`No 5etools entry for "${def.name}"`, 2e3);
              return;
            }
            new FiveEDataModal(this.app, def.name ?? "Item", render5eDescription(entry)).open();
          });
        }
      }
    }
    const racialTraits = char.race?.racialTraits ?? [];
    const feats = char.feats ?? [];
    if (racialTraits.length || feats.length) {
      const featSection = this.sectionEl(mainCol, "Features & Traits");
      const makeFeat = (name, rawDesc, fetchType) => {
        const card = featSection.createEl("div");
        card.style.cssText = "border:1px solid var(--background-modifier-border);border-radius:6px;margin-bottom:6px;overflow:hidden;";
        const hdr = card.createEl("div");
        hdr.style.cssText = "display:flex;align-items:center;justify-content:space-between;padding:8px 12px;cursor:pointer;background:var(--background-secondary);";
        const _hdrSpan = hdr.createEl("span");
        _hdrSpan.setText(name);
        _hdrSpan.style.cssText = "font-size:13px;font-weight:600;";
        const chevron = hdr.createEl("span");
        chevron.setText("\u25B6");
        chevron.style.cssText = "color:var(--text-muted);font-size:10px;transition:transform .2s;";
        const body = card.createEl("div");
        body.style.cssText = "display:none;padding:10px 12px;font-size:12px;color:var(--text-normal);white-space:pre-wrap;background:var(--background-primary);";
        let expanded = false;
        let fetched = false;
        hdr.addEventListener("click", async () => {
          expanded = !expanded;
          body.style.display = expanded ? "block" : "none";
          chevron.style.transform = expanded ? "rotate(90deg)" : "none";
          if (expanded && !fetched) {
            fetched = true;
            if (rawDesc) {
              body.setText(stripHtml(rawDesc));
            } else if (this.plugin.settings.fiveEtoolsEnabled) {
              body.setText("\u23F3 Fetching from 5etools\u2026");
              const entry = await fetch5eData(this.plugin.settings.fiveEtoolsBaseUrl, fetchType, name);
              body.setText(entry ? render5eDescription(entry) : "No description available.");
            } else {
              body.setText("Enable 5etools integration in settings to fetch descriptions.");
            }
          }
        });
        if (this.plugin.settings.fiveEtoolsEnabled) {
          const fetchBtn = hdr.createEl("button");
          fetchBtn.setText("\u{1F4D6}");
          fetchBtn.title = "Refresh from 5etools";
          fetchBtn.style.cssText = "border:1px solid var(--background-modifier-border);background:var(--background-primary);color:var(--text-muted);border-radius:4px;font-size:11px;cursor:pointer;padding:2px 5px;margin-left:8px;";
          fetchBtn.addEventListener("click", async (e) => {
            e.stopPropagation();
            fetchBtn.setText("\u23F3");
            fetchBtn.setAttribute("disabled", "");
            const entry = await fetch5eData(this.plugin.settings.fiveEtoolsBaseUrl, fetchType, name);
            fetchBtn.setText("\u{1F4D6}");
            fetchBtn.removeAttribute("disabled");
            body.setText(entry ? render5eDescription(entry) : "No entry found.");
            body.style.display = "block";
            expanded = true;
            chevron.style.transform = "rotate(90deg)";
          });
        }
      };
      for (const t of racialTraits) {
        if (t.definition?.name) makeFeat(t.definition.name, t.definition.description, "races");
      }
      for (const f of feats) {
        if (f.definition?.name) makeFeat(f.definition.name, f.definition.description, "classfeature");
      }
    }
    const classFeatureSection = this.sectionEl(mainCol, "Class Features");
    for (const cls of char.classes ?? []) {
      const className = cls.definition?.name ?? "Unknown";
      const clsHdr = classFeatureSection.createEl("div");
      clsHdr.setText(`${className} (Level ${cls.level ?? 0})`);
      clsHdr.style.cssText = "font-size:12px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin:6px 0 4px 0;";
    }
    const notesSection = this.sectionEl(mainCol, "Session Notes");
    const notesKey = `dnd-notes-${char.id}`;
    const notesArea = notesSection.createEl("textarea");
    notesArea.value = this.plugin.sessionState.get(notesKey) ?? "";
    notesArea.placeholder = "Add your session notes here\u2026";
    notesArea.style.cssText = "width:100%;min-height:100px;padding:8px;border-radius:6px;border:1px solid var(--background-modifier-border);background:var(--background-primary);color:var(--text-normal);font-size:13px;font-family:var(--font-text);resize:vertical;box-sizing:border-box;";
    notesArea.addEventListener("input", () => this.plugin.sessionState.set(notesKey, notesArea.value));
    const rollSection = this.sectionEl(sideCol, "Roll Log");
    const clearRollBtn = rollSection.createEl("button");
    clearRollBtn.setText("Clear");
    clearRollBtn.style.cssText = "float:right;padding:2px 7px;border-radius:4px;border:1px solid var(--background-modifier-border);background:var(--background-primary);color:var(--text-muted);font-size:11px;cursor:pointer;margin-top:-24px;";
    clearRollBtn.addEventListener("click", () => {
      this.rollLog = [];
      this.refreshRollLog();
    });
    const rollLogContainer = rollSection.createEl("div");
    rollLogContainer.style.cssText = "max-height:220px;overflow-y:auto;";
    this.rollLogEl = rollLogContainer;
    this.refreshRollLog();
    const curr = char.currencies;
    if (curr) {
      const currSection = this.sectionEl(sideCol, "Currency");
      const currRow = currSection.createEl("div");
      currRow.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;";
      const coin = (lbl, val, color) => {
        const c = currRow.createEl("div");
        c.style.cssText = `display:flex;flex-direction:column;align-items:center;background:var(--background-primary);border:1px solid ${color};border-radius:6px;padding:6px 10px;min-width:44px;`;
        const _cv = c.createEl("span");
        _cv.setText(String(val));
        _cv.style.cssText = "font-size:16px;font-weight:700;";
        const _cl = c.createEl("span");
        _cl.setText(lbl);
        _cl.style.cssText = `font-size:10px;color:${color};font-weight:700;`;
      };
      coin("CP", curr.cp ?? 0, "#a16207");
      coin("SP", curr.sp ?? 0, "#6b7280");
      coin("EP", curr.ep ?? 0, "#0891b2");
      coin("GP", curr.gp ?? 0, "#d97706");
      coin("PP", curr.pp ?? 0, "#7c3aed");
    }
    const profSection = this.sectionEl(sideCol, "Proficiencies & Languages");
    const profNames = allMods.filter((m) => m.type === "proficiency" && m.friendlySubtypeName).map((m) => m.friendlySubtypeName ?? "").filter((v, i, a) => v && a.indexOf(v) === i);
    if (profNames.length) {
      const profList = profSection.createEl("div");
      profList.style.cssText = "display:flex;flex-wrap:wrap;gap:4px;";
      profNames.forEach((p) => {
        const chip = profList.createEl("span");
        chip.setText(p);
        chip.style.cssText = "background:var(--background-primary);border:1px solid var(--background-modifier-border);border-radius:12px;padding:2px 8px;font-size:11px;color:var(--text-normal);";
      });
    }
    if (this.plugin.settings.fiveEtoolsEnabled) {
      const badge = sideCol.createEl("div");
      badge.style.cssText = "margin-top:auto;padding:8px;background:var(--background-primary);border:1px solid var(--background-modifier-border);border-radius:6px;font-size:11px;color:var(--text-muted);text-align:center;";
      badge.setText(`\u{1F4D6} 5etools: ${this.plugin.settings.fiveEtoolsBaseUrl}`);
    }
  }
  onClose() {
    this.contentEl.empty();
    this.rollLogEl = null;
  }
};
var FiveEDataModal = class extends import_obsidian.Modal {
  constructor(app, title, content) {
    super(app);
    this.title = title;
    this.content = content;
  }
  onOpen() {
    this.contentEl.createEl("h3", { text: this.title });
    const pre = this.contentEl.createEl("div");
    pre.style.cssText = "white-space:pre-wrap;font-size:13px;color:var(--text-normal);max-height:400px;overflow-y:auto;";
    pre.setText(this.content);
  }
  onClose() {
    this.contentEl.empty();
  }
};
var DnDBeyondSettingTab = class extends import_obsidian.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    new import_obsidian.Setting(containerEl).setName("D&D Beyond account").setDesc(
      this.plugin.settings.cobaltSession ? "\u2705 Logged in \u2014 private characters can be imported." : "Not logged in \u2014 only public characters can be imported. Use the button below for email/password login, or the manual import for Google/Twitch accounts."
    ).addButton((btn) => {
      if (this.plugin.settings.cobaltSession) {
        btn.setButtonText("Log out").onClick(async () => {
          this.plugin.settings.cobaltSession = "";
          await this.plugin.saveSettings();
          this.display();
        });
      } else {
        btn.setButtonText("Log in (email/password)").setCta().onClick(() => {
          this.plugin.openLoginWindow();
        });
      }
    });
    if (!this.plugin.settings.cobaltSession) {
      new import_obsidian.Setting(containerEl).setName("Using Google or Twitch login?").setDesc(
        "Google and Twitch SSO don't work in Electron's popup model. Instead: log in to D&D Beyond in your regular browser, then open DevTools (F12) \u2192 Application \u2192 Cookies \u2192 www.dndbeyond.com, copy the value of the CobaltSession cookie (exact name, PascalCase), and paste it below."
      ).addText((text) => {
        text.setPlaceholder("Paste CobaltSession value\u2026").onChange(
          async (value) => {
            const v = value.trim();
            if (v) {
              this.plugin.settings.cobaltSession = v;
              await this.plugin.saveSettings();
              this.display();
            }
          }
        );
      });
    }
    new import_obsidian.Setting(containerEl).setName("Output folder").setDesc("Vault folder where character notes are saved (leave blank for vault root).").addText(
      (text) => text.setPlaceholder("Characters").setValue(this.plugin.settings.outputFolder).onChange(async (value) => {
        this.plugin.settings.outputFolder = value;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("Include spells").setDesc("Import the full spell list and spell slots.").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.includeSpells).onChange(async (value) => {
        this.plugin.settings.includeSpells = value;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("Include equipment").setDesc("Import the inventory / equipment table.").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.includeEquipment).onChange(async (value) => {
        this.plugin.settings.includeEquipment = value;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("Include features & traits").setDesc("Import racial traits, feats and character personality traits.").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.includeFeatures).onChange(async (value) => {
        this.plugin.settings.includeFeatures = value;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("Include backstory & notes").setDesc("Import character backstory and campaign notes from D&D Beyond.").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.includeBackstory).onChange(async (value) => {
        this.plugin.settings.includeBackstory = value;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("Enable 5etools integration").setDesc("Fetch rich descriptions for spells, items, class features, and racial traits from your self-hosted 5etools instance. Disabled by default.").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.fiveEtoolsEnabled).onChange(async (value) => {
        this.plugin.settings.fiveEtoolsEnabled = value;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("5etools base URL").setDesc("Base URL of your self-hosted 5etools instance (e.g. https://5e.tools or http://localhost:5000). Only used when the integration is enabled.").addText(
      (text) => text.setPlaceholder("https://5e.tools").setValue(this.plugin.settings.fiveEtoolsBaseUrl).onChange(async (value) => {
        this.plugin.settings.fiveEtoolsBaseUrl = value.trim();
        await this.plugin.saveSettings();
      })
    );
  }
};
