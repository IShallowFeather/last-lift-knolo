# Foxglove / Map / 平面圖

Foxglove is a fictional exhibition hall. A visitor needs a step-free route from Gate to Print. These are all the links in the model. Travel works in both directions. Times are whole minutes. The stairs are a tempting shortcut but can never count, even with an open report.

The lower level has a foyer and a cafe. Two separate lifts rise to a loft and a deck. A bridge links the upper landings. A working lift alone does not guarantee an onward path.

```json
{"card":"map","start":"Gate","goal":"Print","links":[
  ["Foyer","Gate","West",2,"level"],
  ["West lift","West","Loft",2,"lift"],
  ["Gallery","Loft","Print",2,"level"],
  ["Cafe","Gate","East",3,"level"],
  ["East lift","East","Deck",2,"lift"],
  ["Terrace","Deck","Print",3,"level"],
  ["Bridge","Loft","Deck",1,"level"],
  ["Stairs","Gate","Print",1,"stairs"]
]}
```

The diagram describes connectivity only. The upper landing names are Loft and Deck. Neither a real building nor evacuation advice.
