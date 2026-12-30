"""Download the Overture Maps layers for Hamilton into the folder given as argv[1].
Needs pyarrow. Overture keeps only recent releases: update RELEASE if this one is gone."""
import os
import sys

import pyarrow.compute as pc
import pyarrow.dataset as ds
import pyarrow.fs as fs
import pyarrow.parquet as pq

RELEASE = "2026-12-16.0"
WEST, SOUTH, EAST, NORTH = -70.915, 42.575, -70.795, 42.665
LAYERS = [("transportation", "segment"), ("buildings", "building"), ("places", "place"), ("base", "water"),
          ("base", "land_use"), ("base", "infrastructure"), ("base", "land")]

options = {"anonymous": True, "region": "us-west-2"}
if os.environ.get("HTTPS_PROXY"):
    options["proxy_options"] = os.environ["HTTPS_PROXY"]
if os.environ.get("SSL_CERT_FILE"):
    options["tls_ca_file_path"] = os.environ["SSL_CERT_FILE"]
s3 = fs.S3FileSystem(**options)
box = ((pc.field("bbox", "xmin") < EAST) & (pc.field("bbox", "xmax") > WEST)
       & (pc.field("bbox", "ymin") < NORTH) & (pc.field("bbox", "ymax") > SOUTH))
os.makedirs(sys.argv[1], exist_ok=True)
for theme, kind in LAYERS:
    data = ds.dataset(f"overturemaps-us-west-2/release/{RELEASE}/theme={theme}/type={kind}/", filesystem=s3, format="parquet")
    table = data.to_table(filter=box)
    pq.write_table(table, os.path.join(sys.argv[1], kind + ".parquet"))
    print(kind, table.num_rows, flush=True)
