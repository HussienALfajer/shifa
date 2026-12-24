// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

/// Of `verified`: the request’s state. Of `clinic_published`: the page’s state.
@JsonEnum()
enum ListingDetail {
  @JsonValue('not_sent')
  notSent('not_sent'),
  @JsonValue('in_review')
  inReview('in_review'),
  @JsonValue('returned')
  returned('returned'),
  @JsonValue('stopped')
  stopped('stopped'),
  @JsonValue('never')
  never('never'),
  @JsonValue('suspended')
  suspended('suspended');

  const ListingDetail(this.json);

  final String? json;
  String toJson() {
    final value = json;
    if (value == null) {
      throw StateError(
        'Cannot convert enum value with null JSON representation to String. '
        'This usually happens for \$unknown or @JsonValue(null) entries.',
      );
    }
    return value as String;
  }

  @override
  String toString() => json?.toString() ?? super.toString();
}
