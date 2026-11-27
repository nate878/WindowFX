// SPDX-License-Identifier: GPL-3.0-or-later
export const APP_ID = 'dev.windowfx.Studio';
export const BUS_NAME = 'dev.windowfx.Shell';
export const BUS_PATH = '/dev/windowfx/Shell';
export const BUS_IFACE = 'dev.windowfx.Shell';
export const BUS_XML = `<node><interface name="${BUS_IFACE}">
  <method name="Control">
    <arg name="action" type="s" direction="in"/>
    <arg name="options" type="s" direction="in"/>
    <arg name="state" type="s" direction="out"/>
  </method>
  <method name="PickWindow"><arg name="window" type="s" direction="out"/></method>
  <method name="Status"><arg name="status" type="s" direction="out"/></method>
  <method name="Metrics">
    <arg name="command" type="s" direction="in"/>
    <arg name="status" type="s" direction="out"/>
  </method>
</interface></node>`;
