# [Interactive map](https://kartickvad.github.io/cold-cities/)

<br>
<br>
<br>

Find a cold city to move to, color-coded by how many hot hours it has had over the past decade, accounting for humidity and elevation, at a 1 km resolution.

30C with high humidity (such as in a coastal city) feels much hotter than with low humidity. To account for this, we use the [heat index](https://en.wikipedia.org/wiki/Heat_index). It's measured in degrees, like temperature, but it's a "feels like" temperature. So 30C temperature with high humidity might result in a heat index of 32C.

Every hour where the heat index > 30C is considered hot.

We count the number of hot hours each place has had over a decade, and compare that with a reference point of Bangalore. We then color code based on whether it has more hot, similar, or significantly fewer.

### Method in detail
- **Climate:** Every hour over the past decade of ERA5 2 m temperature and 2 m dew point at 0.25°, from the ARCO-ERA5 Zarr store on Google Cloud.
- **Heat index:** We calculate the heat index using the US NWS formula. The Steadman simple formula is applied first. If it gives ≥ 80 °F (26.7 °C), the Rothfusz regression is used with both NWS adjustments. Relative humidity comes from T and Td via the ECMWF/IFS saturation formula, clipped to 0–100 %.
- **Altitude correction:** We have heat index data for every 9 km x 9 km grid. This takes into account the elevation. Except in the case where a small part of the 9 km area is elevated, like Nandi Hills. In that case, we correct for that assuming a 6.5C drop in temperature for every km. The temfor every pixel, temperature and dew point are shifted from the ERA5 cell's model orography to the pixel's GMTED2010 30″ mean elevation at 6.5 °C/km, which keeps dew-point depression constant. Pixels in mostly-sea ERA5 cells (land–sea mask < 0.5) use the nearest adjacent mostly-land cell. Remote islands with no adjacent land cell use their own cell.
- **Exactness:** at fixed dew-point depression, "hot" is monotonic in temperature (verified from −40 to 75 °C). So for each cell and hour there is a critical elevation below which pixels are hot. It is found by evaluating the heat index at the integer elevations around it, and counted per 1 m elevation step. The results are identical to evaluating every pixel at every hour. A brute-force check of 35,618 cell-elevations over all 87,672 hours found 0 mismatches.
- **Grids:** GMTED2010 (−180…180) and ERA5 (0…360) are aligned on an exact 30″ grid (43,200 × 21,600). The ocean and lake mask is GSHHG full resolution. Antarctica is everything south of 60° S.
- **Labels:** GeoNames places, ranked by metro GDP. Published figures come from Wikipedia's *List of cities by GDP*. Other places use population × state/regional GDP per capita (Kummu et al. 2025, PPP), converted to US$ with the World Bank nominal/PPP ratio. National figures are the fallback.

### Files
- `tiles/` Web Mercator colour tiles, zoom 0–9, sampled from the full-resolution grid.
- `v/` the full-resolution grid itself, in 2° × 2° chunks: exact 10-year totals per pixel, zlib-compressed. Each chunk holds three byte planes of zig-zag row deltas. Used for click queries.
- `cities.json` label list with GDP rank, minimum zoom and preferred label side.
