<?php
/**
 * Plugin Name: TrimStats Analytics
 * Plugin URI:  https://www.trimstats.com
 * Description: Privacy-first web analytics (4.46 KB gzipped) plus automatic server-side AI crawler tracking for 45 crawlers across 19 providers (ChatGPT, Claude, Gemini, Perplexity, Meta, Apple, Amazon, and more).
 * Version:     1.2.0
 * Author:      TrimStats
 * Author URI:  https://www.trimstats.com
 * License:     GPLv2 or later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Requires at least: 5.8
 * Requires PHP: 7.4
 * Text Domain: trimstats-analytics
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class TrimStats_Analytics {
	const OPTION_KEY = 'trimstats_analytics_options';
	const DEFAULT_COLLECTOR = 'https://collect.trimstats.com';
	const AI_BOT_PATTERN = '/ChatGPT-User|OAI-SearchBot|OAI-AdsBot|GPTBot|Claude-Agent|Claude-User|Claude-SearchBot|ClaudeBot|Claude-Web|anthropic-ai|Google-Agent|Gemini-Deep-Research|Google-NotebookLM|Google-CloudVertexBot|Google-Extended|GoogleOther|Perplexity-User|PerplexityBot|DuckAssistBot|DuckDuckBot|Amzn-User|NovaAct|Amzn-SearchBot|Amazonbot|muse-agent|Meta-ExternalFetcher|Meta-ExternalAgent|FacebookBot|MistralAI-User|Applebot-Extended|Applebot|cohere-training-data-crawler|cohere-ai|Grok-DeepSearch|GrokBot|xAI-Bot|Bytespider|TikTokSpider|CCBot|YouBot|AI2Bot|Diffbot|Omgilibot|webz\.io|Manus-User|Kitesurf\/|Cloudflare-Browser-Run/i';
	const ASSET_PATTERN = '/\.(?:css|js|mjs|cjs|map|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|otf|eot|mp4|mp3|webm|ogg|wav|pdf|zip|gz)$/i';

	/** @var bool */
	private $crawler_reported = false;

	public static function init() {
		$instance = new self();
		add_action( 'admin_menu', array( $instance, 'register_settings_page' ) );
		add_action( 'admin_init', array( $instance, 'register_settings' ) );
		add_action( 'admin_post_trimstats_test_crawler', array( $instance, 'handle_test_crawler' ) );
		add_action( 'wp_head', array( $instance, 'render_tracker_script' ), 1 );
		add_action( 'shutdown', array( $instance, 'maybe_track_ai_crawler' ), 1 );
	}

	/**
	 * @return array<string, mixed>
	 */
	public function get_options() {
		$defaults = array(
			'site_key'         => '',
			'api_key'          => '',
			'collector_url'    => self::DEFAULT_COLLECTOR,
			'track_visitors'   => 1,
			'tracking_mode'    => 'cookieless',
			'friction_enabled' => 0,
			'vitals_enabled'   => 0,
			'errors_enabled'   => 0,
			'exclude_admins'   => 1,
			'track_crawlers'   => 1,
		);
		$saved = get_option( self::OPTION_KEY, array() );
		if ( ! is_array( $saved ) ) {
			$saved = array();
		}
		return wp_parse_args( $saved, $defaults );
	}

	public function register_settings_page() {
		add_options_page(
			'TrimStats Analytics',
			'TrimStats',
			'manage_options',
			'trimstats-analytics',
			array( $this, 'render_settings_page' )
		);
	}

	public function register_settings() {
		register_setting(
			'trimstats_analytics_group',
			self::OPTION_KEY,
			array(
				'type'              => 'array',
				'sanitize_callback' => array( $this, 'sanitize_options' ),
			)
		);
	}

	/**
	 * @param mixed $input
	 * @return array<string, mixed>
	 */
	public function sanitize_options( $input ) {
		$input = is_array( $input ) ? $input : array();
		$existing = $this->get_options();

		$site_key = isset( $input['site_key'] ) ? sanitize_text_field( wp_unslash( $input['site_key'] ) ) : '';
		$raw_api_key = isset( $input['api_key'] ) ? sanitize_text_field( wp_unslash( $input['api_key'] ) ) : '';
		$clean_api_key = preg_replace( '/\s+/', '', $raw_api_key );
		if ( ! empty( $input['clear_api_key'] ) ) {
			$api_key = '';
		} elseif ( is_string( $clean_api_key ) && '' !== $clean_api_key ) {
			$api_key = substr( $clean_api_key, 0, 256 );
		} else {
			$api_key = isset( $existing['api_key'] ) && is_string( $existing['api_key'] ) ? $existing['api_key'] : '';
		}
		$raw_collector = isset( $input['collector_url'] ) ? trim( wp_unslash( $input['collector_url'] ) ) : '';
		$collector = esc_url_raw( $raw_collector, array( 'https' ) );
		if ( empty( $collector ) || ! wp_http_validate_url( $collector ) ) {
			$collector = self::DEFAULT_COLLECTOR;
		}
		$collector = untrailingslashit( $collector );

		$mode = isset( $input['tracking_mode'] ) && 'first-party' === $input['tracking_mode']
			? 'first-party'
			: 'cookieless';

		return array(
			'site_key'         => trim( $site_key ),
			'api_key'          => $api_key,
			'collector_url'    => $collector,
			'track_visitors'   => ! empty( $input['track_visitors'] ) ? 1 : 0,
			'tracking_mode'    => $mode,
			'friction_enabled' => ! empty( $input['friction_enabled'] ) ? 1 : 0,
			'vitals_enabled'   => ! empty( $input['vitals_enabled'] ) ? 1 : 0,
			'errors_enabled'   => ! empty( $input['errors_enabled'] ) ? 1 : 0,
			'exclude_admins'   => ! empty( $input['exclude_admins'] ) ? 1 : 0,
			'track_crawlers'   => ! empty( $input['track_crawlers'] ) ? 1 : 0,
		);
	}

	public function render_tracker_script() {
		$opts = $this->get_options();
		if ( empty( $opts['site_key'] ) || empty( $opts['track_visitors'] ) ) {
			return;
		}
		if ( ! empty( $opts['exclude_admins'] ) && is_user_logged_in() && current_user_can( 'manage_options' ) ) {
			return;
		}

		$src = trailingslashit( $opts['collector_url'] ) . 't.js';
		$attrs = array(
			'defer'     => true,
			'src'       => esc_url( $src ),
			'data-site' => esc_attr( $opts['site_key'] ),
		);
		if ( 'first-party' === $opts['tracking_mode'] ) {
			$attrs['data-mode'] = 'first-party';
		}
		if ( ! empty( $opts['friction_enabled'] ) ) {
			$attrs['data-friction'] = 'true';
		}
		if ( ! empty( $opts['vitals_enabled'] ) ) {
			$attrs['data-vitals'] = 'true';
		}
		if ( ! empty( $opts['errors_enabled'] ) ) {
			$attrs['data-errors'] = 'true';
		}

		$parts = array();
		foreach ( $attrs as $key => $val ) {
			if ( true === $val ) {
				$parts[] = $key;
			} else {
				$parts[] = sprintf( '%s="%s"', $key, $val );
			}
		}

		echo "\n<script " . implode( ' ', $parts ) . "></script>\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	}

	public function maybe_track_ai_crawler() {
		if ( $this->crawler_reported ) {
			return;
		}
		if ( is_admin() || wp_doing_ajax() || wp_doing_cron() || ( defined( 'REST_REQUEST' ) && REST_REQUEST ) ) {
			return;
		}

		$method = isset( $_SERVER['REQUEST_METHOD'] ) ? strtoupper( sanitize_text_field( wp_unslash( $_SERVER['REQUEST_METHOD'] ) ) ) : 'GET';
		if ( 'GET' !== $method && 'HEAD' !== $method ) {
			return;
		}

		$ua = isset( $_SERVER['HTTP_USER_AGENT'] ) ? sanitize_text_field( wp_unslash( $_SERVER['HTTP_USER_AGENT'] ) ) : '';
		$sig = isset( $_SERVER['HTTP_SIGNATURE'] ) ? trim( sanitize_text_field( wp_unslash( $_SERVER['HTTP_SIGNATURE'] ) ) ) : '';
		$sig_input = isset( $_SERVER['HTTP_SIGNATURE_INPUT'] ) ? trim( sanitize_text_field( wp_unslash( $_SERVER['HTTP_SIGNATURE_INPUT'] ) ) ) : '';
		$sig_agent = isset( $_SERVER['HTTP_SIGNATURE_AGENT'] ) ? trim( sanitize_text_field( wp_unslash( $_SERVER['HTTP_SIGNATURE_AGENT'] ) ) ) : '';
		$has_wba = '' !== $sig && '' !== $sig_input && (
			preg_match( '/tag\s*=\s*"web-bot-auth"/i', $sig_input ) || '' !== $sig_agent
		);

		if ( ! $has_wba && ( '' === $ua || ! preg_match( self::AI_BOT_PATTERN, $ua ) ) ) {
			return;
		}

		$opts = $this->get_options();
		if ( empty( $opts['site_key'] ) || empty( $opts['track_crawlers'] ) ) {
			return;
		}

		$request_uri = isset( $_SERVER['REQUEST_URI'] ) ? sanitize_text_field( wp_unslash( $_SERVER['REQUEST_URI'] ) ) : '/';
		$path_only = wp_parse_url( $request_uri, PHP_URL_PATH );
		if ( ! is_string( $path_only ) || '' === $path_only ) {
			$path_only = '/';
		}
		if ( preg_match( self::ASSET_PATTERN, $path_only ) ) {
			return;
		}

		$this->crawler_reported = true;

		// Use trusted home_url() origin and strip query strings so sensitive tokens never leave WordPress.
		$base_parts = wp_parse_url( home_url( '/' ) );
		$scheme = ! empty( $base_parts['scheme'] ) ? $base_parts['scheme'] : ( is_ssl() ? 'https' : 'http' );
		$host = ! empty( $base_parts['host'] ) ? $base_parts['host'] : '';
		if ( '' === $host ) {
			return;
		}
		$port = ! empty( $base_parts['port'] ) ? ':' . (int) $base_parts['port'] : '';
		$full_url = substr( $scheme . '://' . $host . $port . $path_only, 0, 2048 );

		$status_code = function_exists( 'http_response_code' ) ? (int) http_response_code() : 200;
		if ( $status_code < 100 || $status_code > 599 ) {
			$status_code = 200;
		}

		$trust_proxy = (bool) apply_filters( 'trimstats_trust_proxy_headers', false );

		$country = '';
		if ( $trust_proxy ) {
			if ( ! empty( $_SERVER['HTTP_CF_IPCOUNTRY'] ) ) {
				$country = strtoupper( sanitize_text_field( wp_unslash( $_SERVER['HTTP_CF_IPCOUNTRY'] ) ) );
			} elseif ( ! empty( $_SERVER['HTTP_CLOUDFRONT_VIEWER_COUNTRY'] ) ) {
				$country = strtoupper( sanitize_text_field( wp_unslash( $_SERVER['HTTP_CLOUDFRONT_VIEWER_COUNTRY'] ) ) );
			}
			if ( ! preg_match( '/^[A-Z]{2}$/', $country ) ) {
				$country = '';
			}
		}

		$client_ip = '';
		$ip_candidates = $trust_proxy
			? array(
				'HTTP_CF_CONNECTING_IP',
				'HTTP_TRUE_CLIENT_IP',
				'HTTP_X_REAL_IP',
				'HTTP_X_FORWARDED_FOR',
				'REMOTE_ADDR',
			)
			: array( 'REMOTE_ADDR' );
		foreach ( $ip_candidates as $header_key ) {
			if ( empty( $_SERVER[ $header_key ] ) ) {
				continue;
			}
			$raw_ip = sanitize_text_field( wp_unslash( $_SERVER[ $header_key ] ) );
			$candidate_ip = trim( explode( ',', $raw_ip )[0] );
			if ( 'HTTP_X_FORWARDED_FOR' === $header_key ) {
				$parts = array_values( array_filter( array_map( 'trim', explode( ',', $raw_ip ) ) ) );
				$candidate_ip = '';
				for ( $idx = count( $parts ) - 1; $idx >= 0; $idx-- ) {
					if ( false !== filter_var( $parts[ $idx ], FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE ) ) {
						$candidate_ip = $parts[ $idx ];
						break;
					}
				}
				if ( '' === $candidate_ip && ! empty( $parts ) ) {
					$candidate_ip = $parts[0];
				}
			}
			if ( '' !== $candidate_ip && false !== filter_var( $candidate_ip, FILTER_VALIDATE_IP ) ) {
				$client_ip = $candidate_ip;
				break;
			}
		}

		$payload = array(
			's'  => $opts['site_key'],
			'u'  => $full_url,
			'ua' => substr( $ua, 0, 1024 ),
			'st' => $status_code,
		);
		if ( '' !== $country ) {
			$payload['c'] = $country;
		}
		if ( '' !== $client_ip ) {
			$payload['ip'] = substr( $client_ip, 0, 64 );
		}
		if ( $has_wba ) {
			$payload['m'] = $method;
			$payload['sig'] = substr( $sig, 0, 1024 );
			$payload['sigi'] = substr( $sig_input, 0, 1024 );
			if ( '' !== $sig_agent ) {
				$payload['siga'] = substr( $sig_agent, 0, 512 );
			}
		}

		$endpoint = trailingslashit( $opts['collector_url'] ) . 'v1/crawlers';

		// Flush response to client before outbound HTTP so crawler telemetry never adds TTFB.
		if ( function_exists( 'fastcgi_finish_request' ) ) {
			@fastcgi_finish_request(); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged
		} elseif ( function_exists( 'litespeed_finish_request' ) ) {
			@litespeed_finish_request(); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged
		}

		$headers = array(
			'Content-Type'       => 'application/json',
			'X-TrimStats-Source' => 'wordpress',
		);
		if ( ! empty( $opts['api_key'] ) ) {
			$headers['Authorization'] = 'Bearer ' . $opts['api_key'];
		}

		wp_safe_remote_post(
			$endpoint,
			array(
				'blocking'  => false,
				'timeout'   => 0.5,
				'sslverify' => true,
				'headers'   => $headers,
				'body'      => wp_json_encode( $payload ),
			)
		);
	}

	public function handle_test_crawler() {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( 'Unauthorized' );
		}
		check_admin_referer( 'trimstats_test_crawler_action' );

		$opts = $this->get_options();
		$redirect = admin_url( 'options-general.php?page=trimstats-analytics' );
		if ( empty( $opts['site_key'] ) ) {
			wp_safe_redirect( add_query_arg( 'trimstats_test', 'missing_key', $redirect ) );
			exit;
		}

		$endpoint = trailingslashit( $opts['collector_url'] ) . 'v1/crawlers';
		$test_headers = array(
			'Content-Type'       => 'application/json',
			'X-TrimStats-Source' => 'wordpress',
		);
		if ( ! empty( $opts['api_key'] ) ) {
			$test_headers['Authorization'] = 'Bearer ' . $opts['api_key'];
		}
		$response = wp_safe_remote_post(
			$endpoint,
			array(
				'blocking'  => true,
				'timeout'   => 8,
				'sslverify' => true,
				'headers'   => $test_headers,
				'body'      => wp_json_encode(
					array(
						's'  => $opts['site_key'],
						'u'  => home_url( '/' ),
						'ua' => 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot',
						'st' => 200,
					)
				),
			)
		);

		$ok = ! is_wp_error( $response ) && wp_remote_retrieve_response_code( $response ) === 202;
		wp_safe_redirect( add_query_arg( 'trimstats_test', $ok ? 'ok' : 'error', $redirect ) );
		exit;
	}

	public function render_settings_page() {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}
		$opts = $this->get_options();
		$test_status = isset( $_GET['trimstats_test'] ) ? sanitize_text_field( wp_unslash( $_GET['trimstats_test'] ) ) : '';
		?>
		<div class="wrap">
			<h1>TrimStats Analytics</h1>
			<p>Connect your TrimStats site to track human visitors (<code>4.46 KB</code> gzipped script), browser AI agents, and 45 server-side AI crawlers across 19 providers (ChatGPT, Claude, Gemini, Perplexity, Meta, Apple, Amazon, and more) with zero code.</p>

			<?php if ( 'ok' === $test_status ) : ?>
				<div class="notice notice-success is-dismissible"><p>Test AI crawler hit accepted (HTTP 202). Refresh your TrimStats <strong>AI Traffic</strong> dashboard to view it.</p></div>
			<?php elseif ( 'missing_key' === $test_status ) : ?>
				<div class="notice notice-warning is-dismissible"><p>Save your TrimStats Site Public Key first before sending a test hit.</p></div>
			<?php elseif ( 'error' === $test_status ) : ?>
				<div class="notice notice-error is-dismissible"><p>Could not reach TrimStats collector. Verify your Site Public Key and Collector URL.</p></div>
			<?php endif; ?>

			<form method="post" action="options.php">
				<?php settings_fields( 'trimstats_analytics_group' ); ?>
				<table class="form-table" role="presentation">
					<tr>
						<th scope="row"><label for="trimstats_site_key">Site Public Key</label></th>
						<td>
							<input name="<?php echo esc_attr( self::OPTION_KEY ); ?>[site_key]" id="trimstats_site_key" type="text" value="<?php echo esc_attr( $opts['site_key'] ); ?>" class="regular-text code" placeholder="pk_live_..." />
							<p class="description">Find this in TrimStats under <strong>Site Settings</strong>.</p>
						</td>
					</tr>
					<tr>
						<th scope="row">Human Visitor Tracking</th>
						<td>
							<label>
								<input type="checkbox" name="<?php echo esc_attr( self::OPTION_KEY ); ?>[track_visitors]" value="1" <?php checked( 1, (int) $opts['track_visitors'] ); ?> />
								Inject the TrimStats <code>t.js</code> script in <code>&lt;head&gt;</code> (also tracks AI Referrals &amp; <code>#:~:text=</code> citations)
							</label>
							<br /><br />
							<label>
								<input type="checkbox" name="<?php echo esc_attr( self::OPTION_KEY ); ?>[exclude_admins]" value="1" <?php checked( 1, (int) $opts['exclude_admins'] ); ?> />
								Exclude logged-in WordPress administrators from visitor tracking
							</label>
							<br /><br />
							<label>
								<input type="checkbox" name="<?php echo esc_attr( self::OPTION_KEY ); ?>[friction_enabled]" value="1" <?php checked( 1, (int) $opts['friction_enabled'] ); ?> />
								Track UI friction signals (rage clicks, dead clicks, 90% scroll)
							</label>
							<br /><br />
							<label>
								<input type="checkbox" name="<?php echo esc_attr( self::OPTION_KEY ); ?>[vitals_enabled]" value="1" <?php checked( 1, (int) $opts['vitals_enabled'] ); ?> />
								Track Core Web Vitals RUM (LCP, INP, CLS, FCP, TTFB via <code>data-vitals="true"</code>; zero monthly event quota)
							</label>
							<br /><br />
							<label>
								<input type="checkbox" name="<?php echo esc_attr( self::OPTION_KEY ); ?>[errors_enabled]" value="1" <?php checked( 1, (int) $opts['errors_enabled'] ); ?> />
								Track JavaScript errors &amp; unhandled rejections (via <code>data-errors="true"</code>; PII-scrubbed, 365-day TTL, zero monthly event quota)
							</label>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="trimstats_mode">Identity Mode</label></th>
						<td>
							<select name="<?php echo esc_attr( self::OPTION_KEY ); ?>[tracking_mode]" id="trimstats_mode">
								<option value="cookieless" <?php selected( 'cookieless', $opts['tracking_mode'] ); ?>>Cookie-less (Daily salt, zero storage writes)</option>
								<option value="first-party" <?php selected( 'first-party', $opts['tracking_mode'] ); ?>>First-party ID (localStorage, consent required where applicable)</option>
							</select>
							<p class="description">First-party ID writes <code>_ts_vid</code> and <code>_ts_attr</code> to browser <code>localStorage</code>. Site owners enabling First-party ID are responsible for obtaining any visitor consent required under EU/UK ePrivacy, GDPR, or local laws.</p>
						</td>
					</tr>
					<tr>
						<th scope="row">AI Crawler Tracking</th>
						<td>
							<label>
								<input type="checkbox" name="<?php echo esc_attr( self::OPTION_KEY ); ?>[track_crawlers]" value="1" <?php checked( 1, (int) $opts['track_crawlers'] ); ?> />
								Track 45 non-JS AI crawlers and RFC 9421 signed agents server-side in PHP (non-blocking, excluded from monthly event quota)
							</label>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="trimstats_api_key">API Key (Optional)</label></th>
						<td>
							<?php
							$has_api_key = ! empty( $opts['api_key'] );
							$api_placeholder = $has_api_key
								? 'Saved (' . substr( $opts['api_key'], 0, 10 ) . '...' . substr( $opts['api_key'], -4 ) . ') - leave blank to keep'
								: 'ts_live_...';
							?>
							<input name="<?php echo esc_attr( self::OPTION_KEY ); ?>[api_key]" id="trimstats_api_key" type="password" value="" autocomplete="new-password" class="regular-text code" placeholder="<?php echo esc_attr( $api_placeholder ); ?>" />
							<?php if ( $has_api_key ) : ?>
								<br />
								<label style="display:inline-block;margin-top:6px;">
									<input type="checkbox" name="<?php echo esc_attr( self::OPTION_KEY ); ?>[clear_api_key]" value="1" />
									Clear saved API key
								</label>
							<?php endif; ?>
							<p class="description">Optional workspace API key from TrimStats <strong>API keys</strong>. Sent server-side as <code>Authorization: Bearer</code> so TrimStats can verify crawler IPs in memory against 12 published IP CIDR feeds.</p>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="trimstats_collector">Collector URL</label></th>
						<td>
							<input name="<?php echo esc_attr( self::OPTION_KEY ); ?>[collector_url]" id="trimstats_collector" type="url" value="<?php echo esc_attr( $opts['collector_url'] ); ?>" class="regular-text code" />
							<p class="description">Leave as <code>https://collect.trimstats.com</code> unless self-hosting.</p>
						</td>
					</tr>
				</table>
				<?php submit_button( 'Save TrimStats Settings' ); ?>
			</form>

			<hr />
			<h2>Verify AI Crawler Delivery</h2>
			<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
				<input type="hidden" name="action" value="trimstats_test_crawler" />
				<?php wp_nonce_field( 'trimstats_test_crawler_action' ); ?>
				<?php submit_button( 'Send Test AI Crawler Hit', 'secondary', 'submit', false ); ?>
			</form>
		</div>
		<?php
	}
}

TrimStats_Analytics::init();
