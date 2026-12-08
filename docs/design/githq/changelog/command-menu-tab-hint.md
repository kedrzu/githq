# Command menu: the Tab hint beside the tabs

The command menu's footer was crowded on a tabbed screen (Move, Run, Open submenu, Commands only, Remove context, Switch
tab) and its hints broke inside their labels. "Tab Switch tab" is about the tabs, not the list, so it moves to the right
end of the tab row; the footer keeps the list's keys. Base: `973b70b3`.

## Round 1 · agent brief

Asked (`.context/tab-hint-brief.md`): the hint at the end of the tab row, right-aligned, styled as a footer hint; gone
from the footer; none on a phone. Changed: the tabs component, the footer component, eight footers, four texts.

The `pen` CLI saved the file in format 2.26, which wraps every top-level frame in one page node. The round's output was
unwrapped back to 2.22 (the frames top-level again, nothing else touched), so the diff holds only this round's nodes.
The eight footers keep a now-dangling visibility override for the deleted `N6h4LE`; `bun pen check` accepts it.

Nodes:

- [x] Components · Command menu (`B7AwZ`), `Command / Tabs · underlined` (`F7Iu6`): new `spacer` (`VfqD4`, fill) after
  the last tab and a hidden `Hint Switch tab` (`cq0ii`: `Kbd` "Tab", "Switch tab") at the row's end.
- [x] `Command / Tabs · underlined, with icons` (`RSmeE`): `cq0ii` shown, so every tabbed desktop menu has it.
- [x] `Command / Tabs · underlined, with icons · phone` (`AJjUA`): `cq0ii` hidden; MB278 and MB279 unchanged.
- [x] `Command / Footer` (`Tkzk6`): `Hint Switch tab` (`N6h4LE`) deleted.
- [x] App · Code review (`CEDLB`): footers of CR166 (`lBd8C`), CR167 (`yL7Qx`), CR168 (`L5m6xk`), CR169 (`ZY0hn`),
  CR177 (`S1k1Y`), CR178 (`RjDv2`), CR180 (`IDSCP`) no longer show the hint; captions `NofZT` (CR166), `wbDuw` (CR167)
  and the group note `A79HjE` say it sits at the end of the tab row.
- [x] App · Stacked pull requests (`LIEPU`): SP94's footer (`iw3Vp`) no longer shows the hint; caption `M0uQOW` rewritten.
