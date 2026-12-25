require 'rbconfig'
require 'rubygems'

# Set the environment before Bundler loads plugins, on Windows and Unix alike.
ENV['JEKYLL_ENV'] = ARGV.first == 'serve' ? 'development' : 'production'
exec RbConfig.ruby, Gem.bin_path('bundler', 'bundle'), 'exec', 'jekyll', *ARGV
