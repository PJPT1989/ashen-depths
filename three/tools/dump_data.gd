## Writes the constants of the Godot scripts (areas, monsters, skills, items, heroes) as three/src/data.json:
## godot --headless --path . --script res://three/tools/dump_data.gd
extends SceneTree


func conv(v):
	if v is Color:
		return [snappedf(v.r, 0.001), snappedf(v.g, 0.001), snappedf(v.b, 0.001)]
	if v is Vector2i:
		return [v.x, v.y]
	if v is Dictionary:
		var o := {}
		for k in v:
			o[str(k)] = conv(v[k])
		return o
	if v is Array:
		return v.map(conv)
	return v


func _init() -> void:
	var out := {}
	var from := {
		"act": ["AREAS", "BIOMES"], "monster": ["TYPES", "MODS"],
		"player": ["CLASSES", "CLASS_ORDER"], "skills": ["RESOURCE", "TABS", "ROW_LVL", "START", "INT_KEYS", "FX_TEXT", "DEBUFF_TEXT", "SKILLS"],
		"items": [], "game": ["RANK_TINTS"], "main": ["NPCS", "ELDER_LINES"],
	}
	for s in from:
		var m: Dictionary = load("res://scripts/%s.gd" % s).get_script_constant_map()
		var o := {}
		for k in (from[s] if not from[s].is_empty() else m.keys()):
			o[k] = conv(m[k])
		out[s] = o
	var f := FileAccess.open("res://three/src/data.json", FileAccess.WRITE)
	f.store_string(JSON.stringify(out, " ", false))
	f.close()
	quit()
