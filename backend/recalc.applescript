-- Recalculate one temporary working copy of the SAM workbook in Microsoft Excel.
-- Called by excel_engine.py as:
--   osascript recalc.applescript <copy_posix_path> <copy_file_name> <cell1> <value1> <cell2> <value2> ...
-- Each pair is one Input-sheet cell and the number written to it: the old input cells
-- C6:C12 as 0, and for each of the 16 sector allocations C{row} (baht) and D{row}
-- (sector code). All data arrives as arguments; nothing is ever pasted into this
-- script's text, and no other cell is written.
-- Only the workbook opened here is touched; other open workbooks are left alone,
-- and Excel's own settings (calculation mode etc.) are not changed.

on run argv
	set n to count of argv
	if n < 4 or (n mod 2) is not 0 then error "expected path, name and cell/value pairs"
	set copyPath to item 1 of argv
	set copyName to item 2 of argv

	tell application "Microsoft Excel"
		set oldAlerts to display alerts
		set display alerts to false
		try
			open workbook workbook file name copyPath update links do not update links
			set wb to workbook copyName
			set ws to worksheet "Input" of wb
			repeat with i from 3 to n by 2
				set value of range (item i of argv) of ws to ((item (i + 1) of argv) as real)
			end repeat
			calculate full rebuild
			save wb
			close wb saving no
		on error errMsg number errNum
			try
				close workbook copyName saving no
			end try
			set display alerts to oldAlerts
			error errMsg number errNum
		end try
		set display alerts to oldAlerts
	end tell
	return "ok"
end run
