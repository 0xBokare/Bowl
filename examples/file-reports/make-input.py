"""Create the sample binary input once, without overwriting existing data."""
import gzip

with gzip.open("minimum.txt.gz", "xb") as output:
    output.write(b"2\n")
