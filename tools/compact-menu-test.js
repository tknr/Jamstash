'use strict';
// Run the actual AppController with controlled viewport and storage fixtures.
var assert = require('assert');
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var source = fs.readFileSync(path.join(__dirname, '../app/common/main-controller.js'), 'utf8');

function create(options) {
    options = options || {};
    var state = {width: options.width || 1366, height: options.height || 768};
    var stored = options.saved;
    var listeners = [], destroyed, hideCount = 0;
    var root = {};
    var scope = {
        $watchCollection: function () {},
        $evalAsync: function (cb) { cb(); },
        $on: function (event, cb) { if (event === '$destroy') { destroyed = cb; } }
    };
    Object.setPrototypeOf(scope, root); // Angular child scopes inherit root bindings.
    function match(query) {
        if (query.indexOf('500px') >= 0) { return state.width <= 767 || (state.width <= 1024 && state.height <= 500); }
        return state.width <= (query.indexOf('1199px') >= 0 ? 1199 : 767);
    }
    var window = {
        localStorage: {
            getItem: function (key) { assert.strictEqual(key, 'jamstash.topMenuOpen'); if (options.blocked) { throw Error('storage denied'); } return stored; },
            setItem: function (key, value) { assert.strictEqual(key, 'jamstash.topMenuOpen'); if (options.blocked) { throw Error('storage denied'); } stored = value; }
        },
        matchMedia: function (query) {
            var m = {query: query, matches: match(query), callback: null,
                addListener: function (cb) { this.callback = cb; },
                removeListener: function (cb) { assert.strictEqual(this.callback, cb); this.callback = null; }};
            listeners.push(m);
            return m;
        }
    };
    function $(target) {
        return {mouseenter: function () {}, mouseleave: function () {}, on: function () {}, keydown: function () {},
            hide: function () { assert.strictEqual(target, 'div.submenu'); hideCount++; }};
    }
    $.ajaxSetup = function () {};
    var globals = {settings: {Server: '', Username: '', Password: '', ShowQueue: false}};
    var args = {
        $scope:scope, $rootScope:root, $window:window,
        $cookieStore:{get:function() {}}, globals:globals,
        persistence:{getSettings:function() {}},
        utils:{getValue:function() {}, switchTheme:function() {}},
        player:{queue:[]}
    };
    var angular = {module: function () { return {controller: function (name, dependencies) {
        assert.strictEqual(name, 'AppController');
        dependencies[dependencies.length - 1].apply(null, dependencies.slice(0, -1).map(function (key) { return args[key]; }));
    }}; }};
    vm.runInNewContext(source, {angular:angular, $:$, window:window, document:{}, console:console});
    return {
        root:root, toggle:scope.toggleTopMenu, saved:function () { return stored; },
        hidden:function () { return hideCount; },
        resize:function (width,height) {
            state.width=width; state.height=height;
            listeners.forEach(function (m) {
                var next=match(m.query);
                if (next !== m.matches) { m.matches=next; if(m.callback){m.callback(m);} }
            });
        },
        destroy:function () { destroyed(); assert(listeners.every(function (m) { return m.callback === null; })); }
    };
}
var pc=create();
assert.strictEqual(pc.root.layout.menuOpen,true);
assert.strictEqual(pc.saved(),undefined);
pc.resize(375,667);
assert.strictEqual(pc.root.layout.menuOpen,false);
pc.resize(1366,768);
assert.strictEqual(pc.root.layout.menuOpen,true);
pc.root.layout.artistsOpen=true;
pc.root.layout.queueOpen=true;
pc.toggle();
assert.strictEqual(pc.root.layout.menuOpen,false);
assert.strictEqual(pc.root.layout.artistsOpen,true);
assert.strictEqual(pc.root.layout.queueOpen,true);
assert.strictEqual(pc.saved(),'false');
assert.strictEqual(pc.hidden(),2);
pc.resize(667,375);
assert.strictEqual(pc.root.layout.menuOpen,false);
pc.toggle();
assert.strictEqual(pc.saved(),'true');
pc.resize(375,667);
assert.strictEqual(pc.root.layout.menuOpen,true);
pc.destroy();
assert.strictEqual(create({width:375,height:667}).root.layout.menuOpen,false);
assert.strictEqual(create({width:812,height:375}).root.layout.menuOpen,false);
assert.strictEqual(create({width:375,height:667,saved:'true'}).root.layout.menuOpen,true);
assert.strictEqual(create({saved:'false'}).root.layout.menuOpen,false);
assert.strictEqual(create({saved:'invalid'}).root.layout.menuOpen,true);
var blocked=create({width:375,height:667,blocked:true});
assert.strictEqual(blocked.root.layout.menuOpen,false);
blocked.toggle();
assert.strictEqual(blocked.root.layout.menuOpen,true);
blocked.resize(1366,768);
blocked.resize(375,667);
assert.strictEqual(blocked.root.layout.menuOpen,true);
blocked.toggle();
assert.strictEqual(blocked.root.layout.menuOpen,false);
blocked.destroy();
console.log('Compact menu: responsive defaults, persistence, blocked storage, pane isolation and listener cleanup passed');
