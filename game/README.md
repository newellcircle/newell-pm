# Blackout: Hamilton

An isometric survival game set in downtown Hamilton, Massachusetts after the power and water grids fail.
Survive as long as you can. Inspired by Project Zomboid, without the zombies.

## Play

Open `index.html` in a desktop browser. There is nothing to install or build.
`python tools/bundle.py blackout.html` makes a single file you can send to someone.

The game saves itself in the browser. Death deletes the save.

## What is real and what is not

| Real | Invented |
| --- | --- |
| Streets, rail line, water, building footprints | Room layouts and furniture |
| Addresses, house style, year built, stories, room count | Loot |
| Business and landmark names | Every resident |

Each footprint is rotated to line up with the tile grid, so a building's angle can differ from reality.
Business listings come from open map data, so some are out of date or misplaced.
Owner names, owner addresses and sale prices are never copied out of the property records.

## Rebuild the map

```sh
pip install pyarrow pyshp pyproj shapely
curl -O https://s3.us-east-1.amazonaws.com/download.massgis.digital.mass.gov/shapefiles/l3parcels/L3_SHP_M119_HAMILTON.zip
unzip L3_SHP_M119_HAMILTON.zip -d parcels
python tools/fetch_overture.py overture
python tools/build_map.py parcels overture
```

To cover more of town, change `WEST, SOUTH, EAST, NORTH` in `tools/build_map.py`.

## Data credits

Property parcels: MassGIS. Buildings, roads, water and places: [Overture Maps](https://overturemaps.org),
including data © OpenStreetMap contributors (ODbL).

## Not in this version

Driving, the rest of Hamilton, sound, animals other than coyotes, and farming (seeds can be found but not planted).
