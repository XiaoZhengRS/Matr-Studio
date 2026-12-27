/*
 * Sea breeze — a small procedural, silent animation for Matr Studio.
 * World coordinates in the foreground are projected into a 960 x 540 frame.
 * See render-sea.py to produce the VP9 clip.
 */
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <vector>
#ifdef _WIN32
#include <fcntl.h>
#include <io.h>
#endif

using namespace std;
constexpr int W = 960, H = 540, AA = 2, WW = W * AA, HH = H * AA, horizon = 282;
constexpr float sunX = 674, sunY = 153;
struct Color {
    float r, g, b;
    Color operator+(Color v) const { return {r + v.r, g + v.g, b + v.b}; }
    Color operator*(float v) const { return {r * v, g * v, b * v}; }
};
constexpr Color white{255, 255, 255};
float sat(float x) { return clamp(x, 0.f, 1.f); }
float sq(float x) { return x * x; }
float mix(float a, float b, float t) { return a + (b - a) * t; }
Color mix(Color a, Color b, float t) { return a * (1 - t) + b * t; }
float smooth(float a, float b, float x) {
    float r = sat((x - a) / (b - a));
    return r * r * (3 - 2 * r);
}
float random01(int x, int y) {
    uint32_t v = x * 198491317u + y * 6542989u;
    v ^= v >> 16;
    v *= 0x7feb352dU;
    v ^= v >> 15;
    v *= 0x846ca68bU;
    v ^= v >> 16;
    return (v & 65535) * (.00001525902f);
}
float noise(float x, float y) {
    int i = floorf(x), j = floorf(y);
    float u = x - i, v = y - j;
    u *= u * (3 - 2 * u);
    v *= v * (3 - 2 * v);
    return mix(mix(random01(i, j), random01(i + 1, j), u),
               mix(random01(i, j + 1), random01(i + 1, j + 1), u), v);
}
float field(float x, float y, int lod = 5) {
    float s = 0, amp = .53f;
    for (int i = 0; i < lod; i++) {
        s += amp * noise(x, y);
        amp *= .51f;
        float nx = 1.8f * x + 1.02f * y + 11;
        y = 1.8f * y - 1.02f * x + 23;
        x = nx;
    }
    return s;
}

// The banks are made of drifting ellipsoids with layered turbulence.
struct Lobe {
    float x, y, w, h;
};
const Lobe clouds[] = {{-36, 139, 98, 95},  {50, 161, 60, 54},   {95, 142, 50, 51},  {150, 149, 54, 58},
                       {130, 214, 107, 55}, {195, 200, 80, 45},  {128, 167, 70, 65}, {206, 145, 60, 102},
                       {228, 142, 39, 86},  {257, 166, 59, 72},  {295, 175, 34, 45}, {346, 201, 60, 56},
                       {394, 216, 48, 43},  {421, 237, 53, 28},  {498, 243, 52, 24}, {550, 253, 51, 26},
                       {921, 151, 94, 63},  {984, 102, 66, 114}, {872, 179, 65, 67}, {812, 196, 31, 27},
                       {787, 233, 65, 43},  {743, 244, 75, 21},  {678, 258, 105, 18}};
float mass(float x, float y) {
    float h = -100;
    for (auto &p : clouds) {
        float d = 1 - sq((x - p.x) / p.w) - sq((y - p.y) / p.h);
        h = max(h, d * min(p.w, p.h) * .5f);
    }
    return h;
}
Color sky(float x, float y, float t) {
    float sy = sat(y / horizon);
    Color c = mix({16, 103, 191}, {53, 188, 239}, smooth(0, .67f, sy));
    c = mix(c, {211, 242, 255}, smooth(.48f, 1.f, sy));
    float d = sqrtf(sq(x - sunX) + sq(y - sunY));
    float u = x - 3 * t, v = y;
    float cirrus = field(.005f * u - .02f * v, .045f * v, 5);
    c = mix(c, white, smooth(.53f, .79f, cirrus) * .56f);
    float warp = field(u * .024f, v * .024f, 6);
    float m = mass(u, v) + (warp - .53f) * 49;
    // A cloud's sun-facing shelves catch light while the lower lobes reflect the sea.
    if (m > -3) {
        float small = field(u * .039f + 5, v * .039f + 2, 5);
        float variation = field(u * .012f, v * .015f, 5);
        float lit = mass(u + (u < sunX ? 14.f : -14.f), v - 16) + (small - .5f) * 44;
        float shadow = lit + 24 * variation - 15 + sy * 8;
        Color p = mix({255, 255, 251}, {203, 232, 253}, smooth(0, 8, shadow));
        p = mix(p, {128, 192, 242}, smooth(8, 25, shadow));
        p = mix(p, {106, 173, 232}, smooth(25, 30, shadow));
        p = mix(p, {242, 253, 255}, .7f * smooth(.54f, .7f, variation));
        p = mix(p, {255, 255, 245}, .9f * smooth(7, 1, m));
        c = mix(c, p, smooth(-1, 1, m));
    }
    float wisp = field(u * .009f + .03f, v * .09f);
    c = mix(c, white, smooth(.57f, .72f, wisp) * .67f * smooth(102, 270, y));
    float rays = noise(atan2f(x - sunX, y - sunY) * 17 + 24, 1);
    c = mix(c, {255, 246, 214}, .14f * expf(-d / 280) * rays * rays);
    c = mix(c, {255, 245, 212}, .45f * expf(-sq(d / 165)));
    c = c + Color{98, 75, 38} * expf(-d / 67);
    return mix(c, {255, 255, 249}, smooth(18, 15, d));
}

float coast(float x, int i) {
    const float center[] = {130, 44, 12, 1020, 1075};
    const float width[] = {386, 364, 236, 228, 205};
    const float height[] = {58, 83, 93, 47, 36};
    float a = 1 - fabsf(x - center[i]) / width[i];
    float s = x * .029f;
    float n = field(s * .29f, 23 * i + .44f, 6);
    return horizon + 1.9f * i - height[i] * a - (n - .45f) * 45 - 3 * noise(s * 15, i);
}
Color land(float x, float y, Color c) {
    if (y < 125 || y > horizon + 9)
        return c;
    const Color hills[] = {
        {117, 175, 208}, {67, 135, 182}, {23, 98, 139}, {118, 176, 211}, {66, 140, 168}};
    for (int i = 0; i < 5; i++) {
        float shore = horizon + i * 1.6f;
        float edge = coast(x, i);
        if (y < edge || y > shore)
            continue;
        float slope = field(.033f * (x - .68f * y), y * .015f + i * 4, 5);
        float trees = field(.17f * x, .21f * y, 4);
        c = hills[i];
        c = mix(c, {137, 208, 164},
                smooth(.43f, .7f, slope + .25f * (trees - .5f)) * (i == 2 ? .68f : .26f));
        c = mix(c, {185, 232, 240}, .25f * smooth(0, 60, y - edge));
        if (i == 2 && y > 248 + 27 * noise(x * .037f, 55)) {
            c = mix(c, {44, 102, 78}, trees);
            float py = y * .32f + noise(.031f * x, 0) * 2;
            int row = int(py);
            float px = x + row * 13;
            int cell = floorf(px / 5);
            float q = random01(cell, row);
            float h = fmodf(py, 1);
            float w = fmodf(px, 5);
            if (q > .31f && w < 1.6f + 2.9f * q && h > q * .33f) {
                c = h < .3f + .2f * q ? Color{179, 123, 98} : mix({198, 187, 170}, {240, 244, 239}, q);
                if (w < 1.6f)
                    c = c * .64f;
                if (w > 2.5f && w < 3.2f && h < .78f && h > .5f)
                    c = c * .44f;
            }
        }
        c = mix(c, {246, 248, 237}, .8f * smooth(shore - 1, shore, y));
    }
    return c;
}

Color sea(float x, float y, float t) {
    float f = max(.001f, (y - horizon) / (H - horizon));
    // Perspective projection onto ocean plane. Different swells travel at
    // distinct phase velocities with short ripples moving over their crests.
    float z = 1 / (f + .048f), u = (x - 480) * z;
    float v = z * 220;
    float a = noise(u * .004f - t * .4f, v * .008f + t * .23f);
    float b = noise(u * .013f + t * .18f, v * .042f + a * 3 - t * .6f);
    float r = noise(u * .037f - t * .68f, v * .11f + b * 1.7f - t * .94f);
    float detail = noise(u * .078f + t * .75f, v * .25f + r - t * .9f);
    float swell = .26f * a + .36f * b + .24f * r + .14f * detail;
    Color c = mix({32, 108, 177}, {15, 171, 203}, smooth(.04f, .63f, f));
    c = mix(c, {21, 221, 206}, smooth(.5f, 1.04f, f));
    float shade = field(x * .011f, y * .022f - .18f * t, 3);
    c = mix(c, {1, 77, 125}, .39f * smooth(.42f, .67f, shade));
    c = mix(c, {13, 61, 106}, smooth(.49f, .22f, swell) * .68f);
    c = mix(c, {117, 238, 239}, smooth(.48f, .69f, swell) * .67f);
    c = mix(c, {212, 247, 255}, smooth(.64f, .73f, swell) * .63f);
    float landreflection = smooth(330, 135, x + (swell - .5f) * 160) * smooth(.4f, .04f, f);
    c = mix(c, {16, 83, 119}, landreflection * .69f);
    float path = (x - sunX) / (44 + f * 166);
    float sun = expf(-path * path);
    float speckle = smooth(.64f - .28f * sun, .74f - .27f * sun, .33f * b + .33f * r + .34f * detail);
    float shine = speckle * (.15f + .75f * sun);
    c = mix(c, {255, 235, 177}, .29f * sun);
    c = mix(c, {255, 255, 246}, shine);
    c = c + Color{36, 23, 3} * (sun * shine);
    c = mix(c, white, smooth(.81f, .88f, detail * .54f + r * .46f) * smooth(.0f, .12f, f));
    return mix(c, {190, 236, 248}, .65f * smooth(.029f, 0, f));
}

struct P {
    float x, y;
};
Color buffer[HH][WW];
uint8_t rgb[H][W][3];
void poly(vector<P> vertices, Color color, float alpha = 1) {
    float x1 = W, x2 = 0, y1 = H, y2 = 0;
    for (auto p : vertices) {
        x1 = min(x1, p.x);
        x2 = max(x2, p.x);
        y1 = min(y1, p.y);
        y2 = max(y2, p.y);
    }
    for (int j = max(0, int(y1 * AA)); j < min(HH, int(y2 * AA) + 1); j++)
        for (int i = max(0, int(x1 * AA)); i < min(WW, int(x2 * AA) + 1); i++) {
            float x = (i + .5f) / AA, y = (j + .5f) / AA;
            bool in = false;
            P a = vertices.back();
            for (auto b : vertices) {
                if ((a.y > y) != (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x)
                    in = !in;
                a = b;
            }
            if (in)
                buffer[j][i] = mix(buffer[j][i], color, alpha);
        }
}
void sailboat(float x, float y, float size, float t) {
    auto draw = [&](vector<P> v, Color col, float alpha = 1) {
        float roll = .028f * sinf(t * 3 + size * 20);
        for (auto &p : v)
            p = {x + size * (p.x - p.y * roll), y + size * (p.y + p.x * roll)};
        poly(v, col, alpha);
    };
    Color navy{13, 49, 81};
    for (int i = 0; i < 21; i++) {
        float d = random01(32, i);
        float u = -31 + 55 * d - 5 * sinf(2 * t + i);
        float v = 3 + i * 1.32f;
        draw({{u, v}, {u + 11, v - 1}, {u + 7, v + 1}}, i % 3 == 0 ? navy : white, .61f - i * .02f);
    }
    draw({{-114, 4}, {-48, 0}, {-18, 0}, {-26, 3}, {-61, 4}}, white, .48f);
    for (int i = 0; i < 32; i++) {
        float d = fmodf(random01(i, 4) + t * .43f, 1);
        float u = -21 - d * 96;
        float v = 2 + random01(i, 39) * d * 9 + sinf(6 * t + i);
        draw({{u, v}, {u + 18, v - .4f}, {u + 15, v + 1.f}}, white, .81f - .8f * d);
    }
    draw({{-36, -7}, {37, -8}, {23, 1}, {-28, 2}}, navy);
    draw({{-36, -8}, {37, -9}, {31, -5}, {-34, -4}}, white);
    draw({{-25, -8}, {-21, -14}, {-7, -15}, {8, -10}, {12, -8}}, white);
    draw({{-22, -9}, {-19, -13}, {-12, -13}, {-12, -10}}, navy);
    draw({{-10, -13}, {-7, -13}, {3, -10}, {-10, -10}}, navy);
    draw({{-32, -5}, {-8, -6}, {28, -6}, {-28, -4}}, Color{211, 76, 46});
    draw({{-3, -89}, {36, -9}, {35, -9}, {-3, -86}}, Color{82, 92, 91});
    draw({{-3, -89}, {-32, -8}, {-33, -8}, {-3, -86}}, Color{82, 92, 91});
    draw({{-4, 0}, {-2, -91}, {-1, -91}, {-2, 0}}, navy);
    draw({{-5, -88}, {-5, -17}, {-42, -15}, {-33, -37}, {-20, -61}}, white);
    draw({{-5, -69}, {-5, -17}, {-39, -15}, {-25, -20}, {-11, -38}}, Color{188, 218, 231});
    draw({{-5, -72}, {-7, -50}, {-5, -24}, {-10, -43}}, Color{138, 186, 216});
    draw({{-5, -69}, {-6, -30}, {-12, -19}, {-26, -17}, {-11, -26}}, white, .62f);
    draw({{-5, -18}, {-5, -16}, {-42, -14}, {-42, -15}}, navy);
    draw({{-12, -74}, {-5, -74}, {-5, -71}, {-14, -71}}, Color{241, 92, 50});
    draw({{-1, -76}, {14, -55}, {27, -33}, {32, -16}, {-1, -19}}, Color{255, 252, 232});
    draw({{-1, -74}, {14, -54}, {10, -43}, {0, -22}}, Color{211, 229, 240});
    draw({{12, -55}, {27, -32}, {32, -16}, {27, -18}, {20, -40}}, Color{251, 235, 203});
    draw({{-1, -18}, {16, -16}, {31, -16}, {8, -20}}, white, .68f);
    draw({{-3, -91}, {-18, -88}, {-3, -86}}, Color{237, 79, 41});
}
void gull(float x, float y, float span, float angle, float phase) {
    auto draw = [&](vector<P> v, Color col) {
        for (auto &p : v)
            p = {x + span * (p.x * cosf(angle) - p.y * sinf(angle)),
                 y + span * (p.y * cosf(angle) + p.x * sinf(angle))};
        poly(v, col);
    };
    Color ink{19, 49, 79};
    for (float i : {-1.f, 1.f}) {
        float joint = -.22f - .24f * sinf(phase);
        float tip = joint + .08f - .37f * sinf(phase - .86f);
        draw({{0, .1f},
              {.33f * i, joint + .09f},
              {i, tip},
              {.64f * i, tip - .085f},
              {.38f * i, joint - .074f},
              {.27f * i, joint - .05f},
              {.04f * i, -.025f}},
             ink);
    }
    draw({{-.25f, .1f}, {-.02f, -.05f}, {.13f, -.015f}, {.15f, .07f}, {.035f, .13f}}, ink);
}
void lighthouse() {
    Color red{215, 68, 39}, dark{39, 65, 84};
    poly({{195, 284}, {211, 279}, {224, 276}, {246, 280}, {263, 284}}, dark);
    poly({{219, 278}, {221, 251}, {228, 251}, {230, 278}}, white);
    poly({{219, 278}, {221, 251}, {225, 251}, {224, 278}}, {157, 195, 212});
    poly({{220, 266}, {220, 259}, {229, 259}, {229, 266}}, red);
    poly({{220, 266}, {220, 259}, {225, 259}, {224, 266}}, {149, 71, 57});
    poly({{218, 252}, {218, 249}, {231, 249}, {231, 252}}, dark);
    poly({{221, 249}, {221, 243}, {228, 243}, {228, 249}}, dark);
    poly({{223, 248}, {223, 244}, {227, 244}, {227, 248}}, {255, 249, 198});
    poly({{218, 243}, {224, 238}, {231, 243}}, red);
    poly({{231, 279}, {231, 272}, {241, 272}, {241, 280}}, white);
    poly({{230, 273}, {234, 269}, {241, 269}, {243, 273}}, red);
}
// Occasional four-point glints where the sun skims the wave crests.
void glints(float t) {
    for (int i = 0; i < 55; i++) {
        float f = random01(i, 158), x = sunX + (random01(i, 137) - .5f) * (f * 414 + 60);
        float y = horizon + f * (H - horizon);
        float intensity = powf(max(0.f, cosf(t * 4.5f + i * 3.17f)), 7.f);
        float k = (1 + 5 * f) * intensity;
        if (k < .5f)
            continue;
        for (int j = int(y - k * 2) * AA; j < min(HH, int((y + k * 2) * AA) + 1); j++)
            for (int a = int(x - k * 2) * AA; a < min(WW, int((x + k * 2) * AA) + 1); a++) {
                float dx = (a / float(AA) - x) / k, dy = (j / float(AA) - y) / k;
                float glow = .4f * expf(-sq(dx) - sq(dy)) + expf(-sq(6 * dx) - sq(.9f * dy)) +
                             expf(-sq(dx) - sq(5 * dy));
                buffer[j][a] = buffer[j][a] + Color{130, 86, 69} * (intensity * glow);
            }
    }
}
void render(float t) {
#pragma omp parallel for schedule(dynamic, 8)
    for (int j = 0; j < HH; j++)
        for (int i = 0; i < WW; i++) {
            float x = (i + .5f) / AA, y = (j + .5f) / AA;
            Color c = y < horizon ? sky(x, y, t) : sea(x, y, t);
            buffer[j][i] = land(x, y, c);
        }
    lighthouse();
    glints(t);
    sailboat(371 + 12 * t, 358 + 1.2f * sinf(t * 3), 1.05f, t);
    sailboat(809 + 2 * t, 304 + .4f * sinf(t * 3), .27f, t);
    for (int i = 0; i < 6; i++) {
        float speed = 18 + random01(i, 8) * 15;
        float x = 304 + random01(i, 11) * 180 + t * speed;
        float y = 66 + random01(i, 13) * 111 + 7 * sinf(.96f * t + i * 2.15f) - t * 4;
        gull(x, y, 5 + random01(i, 44) * 8, .28f * sinf(t + i), 3 + i * 5 + t * (5 + i * .33f));
    }
#pragma omp parallel for
    for (int y = 0; y < H; y++)
        for (int x = 0; x < W; x++) {
            Color c{};
            for (int j = 0; j < AA; j++)
                for (int i = 0; i < AA; i++)
                    c = c + buffer[y * AA + j][x * AA + i];
            c = c * (1.f / (AA * AA));
            float grain = (random01(x, y) - .5f) * 3.f;
            rgb[y][x][0] = clamp(c.r + grain, 0.f, 255.f);
            rgb[y][x][1] = clamp(c.g + grain, 0.f, 255.f);
            rgb[y][x][2] = clamp(c.b + grain, 0.f, 255.f);
        }
    fwrite(rgb, 1, sizeof(rgb), stdout);
}
int main(int argc, char **argv) {
#ifdef _WIN32
    _setmode(_fileno(stdout), _O_BINARY);
#endif
    if (argc > 1)
        render(atof(argv[1]));
    else
        for (int f = 0; f < 96; f++)
            render(f / 24.f);
}
