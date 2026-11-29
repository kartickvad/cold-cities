# Cold cities: hours a year with heat index above 30 °C

Interactive map: https://kartickvad.github.io/cold-cities/

Each 30″ pixel (about 1 km) shows the average number of hours a year, over 2016–2025, in which the heat index exceeds 30 °C.

| Colour | Hours a year | Meaning |
|---|---|---|
| Red | more than 866 | hotter than Bangalore |
| Orange | 433–866 | similar to Bangalore, not worth moving for |
| Blue 1 (lightest) | 216–433 | |
| Blue 2 | 108–216 | |
| Blue 3 | 60–108 | |
| Darkest blue | 60 or less | no AC needed |
| Grey | no data | oceans, large lakes, Antarctica |

Bangalore (August Park, 12.9882° N, 77.6708° E) = 865.6 hours a year (866 rounded). Each range includes its upper value.

## Method
- **Climate:** every hour of 2016–2025 (87,672 hours) of ERA5 2 m temperature and 2 m dew point at 0.25°, from the ARCO-ERA5 Zarr store on Google Cloud.
- **Heat index:** US NWS formula. The Steadman simple formula is applied first. If it gives ≥ 80 °F (26.7 °C), the Rothfusz regression is used with both NWS adjustments. Relative humidity comes from T and Td via the ECMWF/IFS saturation formula, clipped to 0–100 %. An hour is hot when HI > 30 °C.
- **Altitude correction:** for every pixel, temperature and dew point are shifted from the ERA5 cell's model orography to the pixel's GMTED2010 30″ mean elevation at 6.5 °C/km, which keeps dew-point depression constant. Pixels in mostly-sea ERA5 cells (land–sea mask < 0.5) use the nearest adjacent mostly-land cell. Remote islands with no adjacent land cell use their own cell.
- **Exactness:** at fixed dew-point depression, "hot" is monotonic in temperature (verified from −40 to 75 °C). So for each cell and hour there is a critical elevation below which pixels are hot. It is found by evaluating the heat index at the integer elevations around it, and counted per 1 m elevation step. The results are identical to evaluating every pixel at every hour. A brute-force check of 35,618 cell-elevations over all 87,672 hours found 0 mismatches.
- **Grids:** GMTED2010 (−180…180) and ERA5 (0…360) are aligned on an exact 30″ grid (43,200 × 21,600). The ocean and lake mask is GSHHG full resolution. Antarctica is everything south of 60° S.
- **Labels:** GeoNames places, ranked by metro GDP. Published figures come from Wikipedia's *List of cities by GDP*. Other places use population × state/regional GDP per capita (Kummu et al. 2025, PPP), converted to US$ with the World Bank nominal/PPP ratio. National figures are the fallback.

## Files
- `tiles/` Web Mercator colour tiles, zoom 0–9, sampled from the full-resolution grid.
- `v/` the full-resolution grid itself, in 2° × 2° chunks: exact 10-year totals per pixel, zlib-compressed. Each chunk holds three byte planes of zig-zag row deltas. Used for click queries.
- `cities.json` label list with GDP rank, minimum zoom and preferred label side.
