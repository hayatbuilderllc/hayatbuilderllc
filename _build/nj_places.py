#!/usr/bin/env python3
"""Generates assets/js/nj-places.js: every real US ZIP code (as a bitmap) and every New Jersey town.
Only needed when the data should be refreshed:
    pip install zipcodes && python3 _build/nj_places.py

Sources
- Municipalities: US Census Bureau 2026 Gazetteer, New Jersey county subdivisions (564 municipalities).
  A name is listed twice where a county has both, say, a borough and a township of that name.
- ZIP codes and postal place names (Short Hills, Toms River...): the `zipcodes` package, refreshed monthly.
"""
import base64, json, os, re

MUNICIPALITIES = {
 "Atlantic": (23, "Absecon, Atlantic City, Brigantine, Buena, Buena Vista, Corbin City, Egg Harbor, Egg Harbor City, Estell Manor, Folsom, Galloway, Hamilton, Hammonton, Linwood, Longport, Margate City, Mullica, Northfield, Pleasantville, Port Republic, Somers Point, Ventnor City, Weymouth"),
 "Bergen": (70, "Allendale, Alpine, Bergenfield, Bogota, Carlstadt, Cliffside Park, Closter, Cresskill, Demarest, Dumont, East Rutherford, Edgewater, Elmwood Park, Emerson, Englewood, Englewood Cliffs, Fair Lawn, Fairview, Fort Lee, Franklin Lakes, Garfield, Glen Rock, Hackensack, Harrington Park, Hasbrouck Heights, Haworth, Hillsdale, Ho-Ho-Kus, Leonia, Little Ferry, Lodi, Lyndhurst, Mahwah, Maywood, Midland Park, Montvale, Moonachie, New Milford, North Arlington, Northvale, Norwood, Oakland, Old Tappan, Oradell, Palisades Park, Paramus, Park Ridge, Ramsey, Ridgefield, Ridgefield Park, Ridgewood, River Edge, River Vale, Rochelle Park, Rockleigh, Rutherford, Saddle Brook, Saddle River, South Hackensack, Teaneck, Tenafly, Teterboro, Upper Saddle River, Waldwick, Wallington, Washington, Westwood, Woodcliff Lake, Wood-Ridge, Wyckoff"),
 "Burlington": (40, "Bass River, Beverly, Bordentown, Bordentown, Burlington, Burlington, Chesterfield, Cinnaminson, Delanco, Delran, Eastampton, Edgewater Park, Evesham, Fieldsboro, Florence, Hainesport, Lumberton, Mansfield, Maple Shade, Medford, Medford Lakes, Moorestown, Mount Holly, Mount Laurel, New Hanover, North Hanover, Palmyra, Pemberton, Pemberton, Riverside, Riverton, Shamong, Southampton, Springfield, Tabernacle, Washington, Westampton, Willingboro, Woodland, Wrightstown"),
 "Camden": (36, "Audubon, Audubon Park, Barrington, Bellmawr, Berlin, Berlin, Brooklawn, Camden, Cherry Hill, Chesilhurst, Clementon, Collingswood, Gibbsboro, Gloucester, Gloucester City, Haddon, Haddonfield, Haddon Heights, Hi-Nella, Laurel Springs, Lawnside, Lindenwold, Magnolia, Merchantville, Mount Ephraim, Oaklyn, Pennsauken, Pine Hill, Runnemede, Somerdale, Stratford, Tavistock, Voorhees, Waterford, Winslow, Woodlynne"),
 "Cape May": (16, "Avalon, Cape May, Cape May Point, Dennis, Lower, Middle, North Wildwood, Ocean City, Sea Isle City, Stone Harbor, Upper, West Cape May, West Wildwood, Wildwood, Wildwood Crest, Woodbine"),
 "Cumberland": (14, "Bridgeton, Commercial, Deerfield, Downe, Fairfield, Greenwich, Hopewell, Lawrence, Maurice River, Millville, Shiloh, Stow Creek, Upper Deerfield, Vineland"),
 "Essex": (22, "Belleville, Bloomfield, Caldwell, Cedar Grove, City of Orange, East Orange, Essex Fells, Fairfield, Glen Ridge, Irvington, Livingston, Maplewood, Millburn, Montclair, Newark, North Caldwell, Nutley, Roseland, South Orange, Verona, West Caldwell, West Orange"),
 "Gloucester": (24, "Clayton, Deptford, East Greenwich, Elk, Franklin, Glassboro, Greenwich, Harrison, Logan, Mantua, Monroe, National Park, Newfield, Paulsboro, Pitman, South Harrison, Swedesboro, Washington, Wenonah, West Deptford, Westville, Woodbury, Woodbury Heights, Woolwich"),
 "Hudson": (12, "Bayonne, East Newark, Guttenberg, Harrison, Hoboken, Jersey City, Kearny, North Bergen, Secaucus, Union City, Weehawken, West New York"),
 "Hunterdon": (26, "Alexandria, Bethlehem, Bloomsbury, Califon, Clinton, Clinton, Delaware, East Amwell, Flemington, Franklin, Frenchtown, Glen Gardner, Hampton, High Bridge, Holland, Kingwood, Lambertville, Lebanon, Lebanon, Milford, Raritan, Readington, Stockton, Tewksbury, Union, West Amwell"),
 "Mercer": (12, "East Windsor, Ewing, Hamilton, Hightstown, Hopewell, Hopewell, Lawrence, Pennington, Princeton, Robbinsville, Trenton, West Windsor"),
 "Middlesex": (25, "Carteret, Cranbury, Dunellen, East Brunswick, Edison, Helmetta, Highland Park, Jamesburg, Metuchen, Middlesex, Milltown, Monroe, New Brunswick, North Brunswick, Old Bridge, Perth Amboy, Piscataway, Plainsboro, Sayreville, South Amboy, South Brunswick, South Plainfield, South River, Spotswood, Woodbridge"),
 "Monmouth": (53, "Aberdeen, Allenhurst, Allentown, Asbury Park, Atlantic Highlands, Avon-by-the-Sea, Belmar, Bradley Beach, Brielle, Colts Neck, Deal, Eatontown, Englishtown, Fair Haven, Farmingdale, Freehold, Freehold, Hazlet, Highlands, Holmdel, Howell, Interlaken, Keansburg, Keyport, Lake Como, Little Silver, Loch Arbour, Long Branch, Manalapan, Manasquan, Marlboro, Matawan, Middletown, Millstone, Monmouth Beach, Neptune, Neptune City, Ocean, Oceanport, Red Bank, Roosevelt, Rumson, Sea Bright, Sea Girt, Shrewsbury, Shrewsbury, Spring Lake, Spring Lake Heights, Tinton Falls, Union Beach, Upper Freehold, Wall, West Long Branch"),
 "Morris": (39, "Boonton, Boonton, Butler, Chatham, Chatham, Chester, Chester, Denville, Dover, East Hanover, Florham Park, Hanover, Harding, Jefferson, Kinnelon, Lincoln Park, Long Hill, Madison, Mendham, Mendham, Mine Hill, Montville, Morris, Morris Plains, Morristown, Mountain Lakes, Mount Arlington, Mount Olive, Netcong, Parsippany-Troy Hills, Pequannock, Randolph, Riverdale, Rockaway, Rockaway, Roxbury, Victory Gardens, Washington, Wharton"),
 "Ocean": (33, "Barnegat, Barnegat Light, Bay Head, Beach Haven, Beachwood, Berkeley, Brick, Eagleswood, Harvey Cedars, Island Heights, Jackson, Lacey, Lakehurst, Lakewood, Lavallette, Little Egg Harbor, Long Beach, Manchester, Mantoloking, Ocean, Ocean Gate, Pine Beach, Plumsted, Point Pleasant, Point Pleasant Beach, Seaside Heights, Seaside Park, Ship Bottom, South Toms River, Stafford, Surf City, Toms River, Tuckerton"),
 "Passaic": (16, "Bloomingdale, Clifton, Haledon, Hawthorne, Little Falls, North Haledon, Passaic, Paterson, Pompton Lakes, Prospect Park, Ringwood, Totowa, Wanaque, Wayne, West Milford, Woodland Park"),
 "Salem": (15, "Alloway, Carneys Point, Elmer, Elsinboro, Lower Alloways Creek, Mannington, Oldmans, Penns Grove, Pennsville, Pilesgrove, Pittsgrove, Quinton, Salem, Upper Pittsgrove, Woodstown"),
 "Somerset": (21, "Bedminster, Bernards, Bernardsville, Bound Brook, Branchburg, Bridgewater, Far Hills, Franklin, Green Brook, Hillsborough, Manville, Millstone, Montgomery, North Plainfield, Peapack and Gladstone, Raritan, Rocky Hill, Somerville, South Bound Brook, Warren, Watchung"),
 "Sussex": (24, "Andover, Andover, Branchville, Byram, Frankford, Franklin, Fredon, Green, Hamburg, Hampton, Hardyston, Hopatcong, Lafayette, Montague, Newton, Ogdensburg, Sandyston, Sparta, Stanhope, Stillwater, Sussex, Vernon, Walpack, Wantage"),
 "Union": (21, "Berkeley Heights, Clark, Cranford, Elizabeth, Fanwood, Garwood, Hillside, Kenilworth, Linden, Mountainside, New Providence, Plainfield, Rahway, Roselle, Roselle Park, Scotch Plains, Springfield, Summit, Union, Westfield, Winfield"),
 "Warren": (22, "Allamuchy, Alpha, Belvidere, Blairstown, Franklin, Frelinghuysen, Greenwich, Hackettstown, Hardwick, Harmony, Hope, Independence, Knowlton, Liberty, Lopatcong, Mansfield, Oxford, Phillipsburg, Pohatcong, Washington, Washington, White"),
}
NOT_PLACES = {"Corporate Mailings", "Shared Firm Zip"}
# Postal shorthand ("Egg Hbr Twp", "N Arlington"). The full names are already in the list, and the
# site expands what a visitor types, so shorthand would only clutter the suggestions.
SHORTHAND = set("""N E S W U Mt Pt Lk Ind Prt Ltl Upr Hlds Lgt Hts Hgts Pk Prk Lks Cy Ch Ter Sta Crk Clfs Hbr St Spgs Sq
Bch Brg Cor Jct Mtn Mtns Ars Plns Inlt Wks Ctr Hse Crst Tw Twp Twps Townshp Boro Jb Mdl Nae Naec Burlngtn Eastamptn Englewd
Gloucstr Hainesprt Harrisn Islnds Kirkwd Vrhes Pilesgrv Pleas Providnce Riv Sergeantsvlle Washingtn Washinton Colls""".split())
SUFFIX = re.compile(r" (Township|Borough|City)$")


def keep(name, towns):
    """True for a postal place name that adds something to the municipality list."""
    known = {t.lower().replace("-", " ") for t in towns}
    if name in NOT_PLACES or SHORTHAND & set(name.split()): return False
    return not {name.lower(), SUFFIX.sub("", name).lower()} & known


def main():
    import zipcodes
    towns = {}  # name -> set of counties
    for county, (count, names) in MUNICIPALITIES.items():
        names = names.split(", ")
        assert len(names) == count, f"{county}: expected {count}, got {len(names)}"
        for n in names: towns.setdefault(n, set()).add(county)
    assert sum(c for c, _ in MUNICIPALITIES.values()) == 564

    bits, nj, postal = bytearray(12500), {}, {}
    for z in zipcodes.list_all():
        code = z["zip_code"]
        if not z["active"]: continue
        bits[int(code) // 8] |= 1 << int(code) % 8
        if z["state"] != "NJ": continue
        if code[:2] not in ("07", "08"): continue  # military mail codes filed under NJ
        county = re.sub(r" County$", "", z["county"])
        assert county in MUNICIPALITIES, z
        nj[code] = z["city"]
        for name in [z["city"], *z["acceptable_cities"]]: postal.setdefault(name, set()).add(county)
    towns.update({n: cs for n, cs in postal.items() if keep(n, towns)})

    counties = list(MUNICIPALITIES)
    data = {"counties": counties,
            "towns": {n: [counties.index(c) for c in sorted(cs)] for n, cs in sorted(towns.items())},
            "zips": nj, "bits": base64.b64encode(bytes(bits)).decode()}
    out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets/js/nj-places.js")
    with open(out, "w") as f:
        f.write("/* Generated by _build/nj_places.py, do not edit. Real US ZIP codes and New Jersey towns. */\n")
        f.write("window.HB_PLACES=" + json.dumps(data, separators=(",", ":")) + ";\n")
    print(len(nj), "NJ ZIP codes,", len(towns), "town names,", os.path.getsize(out), "bytes")


if __name__ == "__main__":
    main()
