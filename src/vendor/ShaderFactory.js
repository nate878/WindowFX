//////////////////////////////////////////////////////////////////////////////////////////
//          )                                                   (                       //
//       ( /(   (  (               )    (       (  (  (         )\ )    (  (            //
//       )\()) ))\ )(   (         (     )\ )    )\))( )\  (    (()/( (  )\))(  (        //
//      ((_)\ /((_|()\  )\ )      )\  '(()/(   ((_)()((_) )\ )  ((_)))\((_)()\ )\       //
//      | |(_|_))( ((_)_(_/(    _((_))  )(_))  _(()((_|_)_(_/(  _| |((_)(()((_|(_)      //
//      | '_ \ || | '_| ' \))  | '  \()| || |  \ V  V / | ' \)) _` / _ \ V  V (_-<      //
//      |_.__/\_,_|_| |_||_|   |_|_|_|  \_, |   \_/\_/|_|_||_|\__,_\___/\_/\_//__/      //
//                                 |__/                                                 //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: GPL-3.0-or-later

'use strict';

import GObject from 'gi://GObject';

import {Shader} from './Shader.js';

//////////////////////////////////////////////////////////////////////////////////////////
// Each effect of Burn-My-Windows owns an instance of this class. It is used to create  //
// shaders whenever a new one is required. It tries to re-use old shaders as much as    //
// possible in order to avoid memory leaks.                                             //
//////////////////////////////////////////////////////////////////////////////////////////

export default class ShaderFactory {

  // Creates a new ShaderFactory. Requires the nick of the effect and a callback function
  // which will be called whenever a new shader is created.
  constructor(nick, setupFunc) {
    // The _freeShaders array contains previously created shaders which are not currently
    // in use.
    this._freeShaders = [];

    // The nick of the effect is required when creating new shaders as it's part of the
    // GLSL source code file name.
    this._nick = nick;

    // Store the setup callback.
    this._setupFunc = setupFunc;
  }

  // ---------------------------------------------------------------- API for extension.js

  getShader() {
    const available = this._freeShaders.pop();
    if (available)
      return available;

    // Cogl caches the pipeline by GType. The registered type captures only the ID.
    const nick = this._nick;
    const typeName = `WindowFXShader_${nick.replaceAll('-', '_')}`;
    if (!GObject.type_from_name(typeName)) {
      GObject.registerClass({GTypeName: typeName}, class ShaderImpl extends Shader {
        _init() {
          super._init(nick);
        }
      });
    }
    const shader = GObject.Object.new(GObject.type_from_name(typeName), {});
    this._setupFunc(shader);
    return shader;
  }

  release(shader) {
    if (this._freeShaders.length < 2)
      this._freeShaders.push(shader);
  }
}
