# Foxglove / Desk log / 設施紀錄

Each row gives the minute after 09:00, a link name and an observation. Some messages arrive out of order. At minute 6, two volunteers disagree on the gallery. At minute 12 both lifts have fresh closure reports.

```json
{"card":"log","reports":[
  [0,"West lift","open"],
  [0,"East lift","closed"],
  [0,"Stairs","open"],
  [0,"Foyer","open"],
  [0,"Cafe","open"],
  [0,"Gallery","open"],
  [0,"Terrace","open"],
  [0,"Bridge","closed"],
  [6,"Foyer","open"],
  [6,"Gallery","closed"],
  [6,"Cafe","open"],
  [6,"Terrace","open"],
  [6,"Gallery","open"],
  [5,"Gallery","closed"],
  [6,"Bridge","closed"],
  [12,"West lift","closed"],
  [12,"East lift","closed"],
  [15,"East lift","open"],
  [15,"Terrace","closed"],
  [15,"Cafe","open"],
  [15,"Gallery","open"],
  [15,"Bridge","open"]
]}
```

All observations are synthetic. The label open on the stairs never changes the step-free constraint.
