"""Test-only GTK X11 source for a native file drag; no app privileges."""
import sys
from pathlib import Path
import gi
gi.require_version("Gtk", "3.0")
from gi.repository import Gtk, Gdk

target = Path(sys.argv[1]).resolve(strict=True)
if target.name != "upload.txt" or not target.parent.parent.name.startswith("owl-native-browser-"):
    raise SystemExit("Only the isolated synthetic fixture is allowed")
window = Gtk.Window(title="0xOwl fixture drag source")
window.set_default_size(220, 90)
window.move(20, 150)
window.set_keep_above(True)
source = Gtk.EventBox()
source.add(Gtk.Label(label="Drag synthetic upload.txt"))
window.add(source)
source.drag_source_set(Gdk.ModifierType.BUTTON1_MASK,
                       [Gtk.TargetEntry.new("text/uri-list", 0, 0)],
                       Gdk.DragAction.COPY)
source.connect("drag-data-get", lambda _w, _ctx, data, _info, _time: data.set_uris([target.as_uri()]))
window.connect("destroy", Gtk.main_quit)
window.show_all()
Gtk.main()
