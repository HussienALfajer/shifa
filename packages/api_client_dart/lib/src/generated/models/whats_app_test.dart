// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'whats_app_test_state.dart';

part 'whats_app_test.g.dart';

@JsonSerializable()
class WhatsAppTest {
  const WhatsAppTest({
    required this.id,
    required this.keyword,
    required this.phone,
    required this.phoneMasked,
    required this.state,
    required this.text,
  });

  factory WhatsAppTest.fromJson(Map<String, Object?> json) =>
      _$WhatsAppTestFromJson(json);

  final String id;
  final String keyword;
  final String phone;
  final String phoneMasked;
  final WhatsAppTestState state;
  final String text;

  Map<String, Object?> toJson() => _$WhatsAppTestToJson(this);
}
