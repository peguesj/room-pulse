-- Preserve room_code in Realtime DELETE payloads so filtered room subscribers
-- receive host clear/reset actions without polling.
alter table public.pulses replica identity full;
