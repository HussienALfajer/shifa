// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'signing_offer.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SigningOffer _$SigningOfferFromJson(Map<String, dynamic> json) => SigningOffer(
  defaultValue: $enumDecode(_$SigningChoiceEnumMap, json['default']),
  imageAvailable: json['imageAvailable'] as bool,
);

Map<String, dynamic> _$SigningOfferToJson(SigningOffer instance) =>
    <String, dynamic>{
      'default': instance.defaultValue,
      'imageAvailable': instance.imageAvailable,
    };

const _$SigningChoiceEnumMap = {
  SigningChoice.hand: 'hand',
  SigningChoice.image: 'image',
};
