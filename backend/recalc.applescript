-- Recalculate one temporary working copy of the SAM workbook in Microsoft Excel.
-- Called by excel_engine.py as:
--   osascript recalc.applescript <copy_posix_path> <copy_file_name> <v1> ... <v7>
-- v1..v7 are baht values for Input!C6:C12. All data arrives as arguments;
-- nothing is ever pasted into this script's text.
-- Only the workbook opened here is touched; other open workbooks are left alone,
-- and Excel's own settings (calculation mode etc.) are not changed.

on run argv
	if (count of argv) is not 9 then error "expected 9 arguments"
	set copyPath to item 1 of argv
	set copyName to item 2 of argv
	set inputCells to {"C6", "C7", "C8", "C9", "C10", "C11", "C12"}

	tell application "Microsoft Excel"
		set oldAlerts to display alerts
		set display alerts to false
		try
			open workbook workbook file name copyPath update links do not update links
			set wb to workbook copyName
			set ws to worksheet "Input" of wb
			repeat with i from 1 to 7
				set value of range (item i of inputCells) of ws to ((item (i + 2) of argv) as real)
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
